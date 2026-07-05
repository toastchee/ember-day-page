const path = require('node:path');
const cdk = require('aws-cdk-lib');
const { Duration, RemovalPolicy, CfnOutput } = cdk;
const dynamodb = require('aws-cdk-lib/aws-dynamodb');
const lambda = require('aws-cdk-lib/aws-lambda');
const cognito = require('aws-cdk-lib/aws-cognito');
const apigwv2 = require('aws-cdk-lib/aws-apigatewayv2');
const integrations = require('aws-cdk-lib/aws-apigatewayv2-integrations');
const authorizers = require('aws-cdk-lib/aws-apigatewayv2-authorizers');
const events = require('aws-cdk-lib/aws-events');
const targets = require('aws-cdk-lib/aws-events-targets');
const scheduler = require('aws-cdk-lib/aws-scheduler');
const sns = require('aws-cdk-lib/aws-sns');
const s3 = require('aws-cdk-lib/aws-s3');
const iam = require('aws-cdk-lib/aws-iam');
const { Construct } = require('constructs');

const SRC = path.join(__dirname, '..', '..', 'src');

class EmberStack extends cdk.Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ── Data: single table + due-date GSI ───────────────────────
    const table = new dynamodb.Table(this, 'Table', {
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
    });
    table.addGlobalSecondaryIndex({
      indexName: 'GSI1',
      partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
    });

    // ── Auth: Cognito (email; Apple/Google federation slots in via
    //    UserPoolIdentityProvider* once client ids/secrets exist) ──
    const userPool = new cognito.UserPool(this, 'Users', {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: { minLength: 10 },
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const userPoolClient = userPool.addClient('Web', {
      authFlows: { userSrp: true },
      // Keep users signed in for a long time on their own device: a 1-year
      // refresh token, with the SDK silently refreshing the 8-hour access/id
      // tokens in the background. This is the "remember me" lever.
      refreshTokenValidity: Duration.days(365),
      accessTokenValidity: Duration.hours(8),
      idTokenValidity: Duration.hours(8),
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL],
        callbackUrls: ['http://localhost:5173/', 'https://example.com/'],
      },
    });

    // ── Photos: private bucket, reached only via pre-signed URLs ─
    const photos = new s3.Bucket(this, 'Photos', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: RemovalPolicy.RETAIN,
      cors: [{
        allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
        allowedOrigins: ['*'],
        allowedHeaders: ['*'],
      }],
    });

    // ── Reminders: SNS topic + notifier + per-user schedules ─────
    const topic = new sns.Topic(this, 'CheckinTopic');

    const notifyFn = new lambda.Function(this, 'NotifyFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      code: lambda.Code.fromAsset(SRC),
      handler: 'notify.handler',
      environment: { TOPIC_ARN: topic.topicArn },
      timeout: Duration.seconds(10),
    });
    topic.grantPublish(notifyFn);

    const scheduleGroup = new scheduler.CfnScheduleGroup(this, 'CheckinSchedules', {
      name: 'ember-checkins',
    });
    const schedulerRole = new iam.Role(this, 'SchedulerRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com'),
    });
    notifyFn.grantInvoke(schedulerRole);

    // ── API: HTTP API (JWT-validated) → CRUD Lambda ──────────────
    const apiFn = new lambda.Function(this, 'ApiFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      code: lambda.Code.fromAsset(SRC),
      handler: 'handler.handler',
      timeout: Duration.seconds(15),
      // 128 MB starves the CPU → ~2s cold starts on the user-facing data call.
      // More memory = proportionally more CPU; cold starts drop to well under 1s.
      memorySize: 1024,
      environment: {
        TABLE_NAME: table.tableName,
        PHOTOS_BUCKET: photos.bucketName,
        SCHEDULE_GROUP: scheduleGroup.name,
        NOTIFY_FN_ARN: notifyFn.functionArn,
        SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
      },
    });
    table.grantReadWriteData(apiFn);
    photos.grantReadWrite(apiFn);
    apiFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['scheduler:CreateSchedule', 'scheduler:UpdateSchedule', 'scheduler:DeleteSchedule'],
      resources: [`arn:aws:scheduler:${this.region}:${this.account}:schedule/${scheduleGroup.name}/*`],
    }));
    apiFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['iam:PassRole'],
      resources: [schedulerRole.roleArn],
    }));

    // Keep-warm: ping the API Lambda every 4 min so it stays hot and the
    // user-facing data call almost never pays a cold start.
    new events.Rule(this, 'ApiWarm', {
      schedule: events.Schedule.rate(Duration.minutes(4)),
      targets: [new targets.LambdaFunction(apiFn, { event: events.RuleTargetInput.fromObject({ warmup: true }) })],
    });

    const api = new apigwv2.HttpApi(this, 'Api', {
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowHeaders: ['authorization', 'content-type'],
      },
    });
    api.addRoutes({
      path: '/api/{proxy+}',
      // no OPTIONS here — API Gateway must answer CORS preflights itself,
      // and an ANY route with a JWT authorizer would 401 them
      methods: [
        apigwv2.HttpMethod.GET,
        apigwv2.HttpMethod.POST,
        apigwv2.HttpMethod.PUT,
        apigwv2.HttpMethod.PATCH,
        apigwv2.HttpMethod.DELETE,
      ],
      integration: new integrations.HttpLambdaIntegration('ApiInt', apiFn),
      authorizer: new authorizers.HttpUserPoolAuthorizer('Jwt', userPool, {
        userPoolClients: [userPoolClient],
      }),
    });

    // ── Nightly roll-over ────────────────────────────────────────
    const rolloverFn = new lambda.Function(this, 'RolloverFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      code: lambda.Code.fromAsset(SRC),
      handler: 'rollover.handler',
      timeout: Duration.minutes(5),
      environment: { TABLE_NAME: table.tableName },
    });
    table.grantReadWriteData(rolloverFn);
    new events.Rule(this, 'Nightly', {
      // 08:05 UTC ≈ just after midnight US-Pacific / small hours US-Eastern.
      schedule: events.Schedule.cron({ minute: '5', hour: '8' }),
      targets: [new targets.LambdaFunction(rolloverFn)],
    });

    // The app is served from the user's own site (danielmaher.io/projects/ember,
    // its own S3 website bucket + CloudFront). This stack is backend-only.

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: userPoolClient.userPoolClientId });
  }
}

module.exports = { EmberStack };
