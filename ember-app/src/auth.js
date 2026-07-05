// Cognito auth (SRP via amazon-cognito-identity-js). Active only in cloud
// mode — i.e. when the build points at the deployed API (VITE_API_URL set).
// In local dev the backend fakes auth with an x-user header instead.

import { CognitoUserPool, CognitoUser, AuthenticationDetails } from 'amazon-cognito-identity-js';

export const cloudAuth = Boolean(import.meta.env.VITE_API_URL);

const pool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || 'us-east-1_TMGCbegZh',
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '52rpqffjo00rkt1krk6gu4qkv5',
});

const cognitoUser = (email) => new CognitoUser({ Username: email, Pool: pool });

export function signIn(email, password) {
  return new Promise((resolve, reject) => {
    cognitoUser(email).authenticateUser(
      new AuthenticationDetails({ Username: email, Password: password }),
      {
        onSuccess: resolve,
        onFailure: reject,
        newPasswordRequired: () => reject(new Error('Password reset required — contact support.')),
      }
    );
  });
}

export function signUp(email, password) {
  return new Promise((resolve, reject) => {
    pool.signUp(email, password, [], null, (err, result) =>
      err ? reject(err) : resolve(result)
    );
  });
}

export function confirmSignUp(email, code) {
  return new Promise((resolve, reject) => {
    cognitoUser(email).confirmRegistration(code, true, (err, result) =>
      err ? reject(err) : resolve(result)
    );
  });
}

// Current ID token, refreshed by the SDK when expired. Null when signed out.
export function currentIdToken() {
  return new Promise((resolve) => {
    const user = pool.getCurrentUser();
    if (!user) return resolve(null);
    user.getSession((err, session) =>
      resolve(err || !session?.isValid() ? null : session.getIdToken().getJwtToken())
    );
  });
}

export function signOut() {
  pool.getCurrentUser()?.signOut();
}
