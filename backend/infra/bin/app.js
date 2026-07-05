const cdk = require('aws-cdk-lib');
const { EmberStack } = require('../lib/ember-stack');

const app = new cdk.App();
new EmberStack(app, 'EmberStack', {
  description: 'Ember day-page app: Cognito + HTTP API + Lambda + DynamoDB + EventBridge + SNS + static hosting',
});
app.synth();
