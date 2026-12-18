# Pomofree Privacy Policy

**Last updated: December 18, 2026**

This policy explains what data the Pomofree application processes and for which purposes.

## 1. Data controller

Pomofree is operated by the person or entity that publishes and administers the application. For data requests, use the contact channel designated on the application's public page.

## 2. Data collected

When using local features, your browser may store settings, tasks, notes, Pomodoro sessions, and interface preferences on your device.

When you create an account and enable cloud synchronization, Supabase may process:

- your chosen username;
- the password, securely handled by Supabase Auth;
- your account's technical identifier;
- synchronized Pomodoro sessions;
- the task title associated with a session;
- the session category;
- start and completion dates;
- session duration and status.

For authentication, the application internally maps a normalized username to a synthetic account address. The synthetic address is not collected from the user as an email address and is not used for email delivery.

Your password is not stored in the application and is not displayed in session history.

## 3. Purposes

Data is used to:

- authenticate users;
- synchronize sessions and history across devices;
- display statistics, tasks, and preferences;
- operate the application and prevent loss of local data;
- respond to account or data requests.

Data is not sold or used for personalized advertising.

## 4. Legal basis

For users in the European Union, processing is based, as applicable, on:

- performance of the application service;
- the user's consent for optional features;
- a legitimate interest in security and service operation;
- legal obligations, where applicable.

## 5. Storage and providers

Local data is stored in localStorage or sessionStorage, depending on the "Stay signed in" option.

Cloud data is processed by Supabase. Access is protected by authentication and Row Level Security policies, so an authenticated user can access only their own sessions.

The administrator may access data only where necessary for administration, support, and security.

## 6. "Stay signed in"

If "Stay signed in" is disabled, authentication sessions are stored in sessionStorage and expire when the browser session ends. If enabled, sessions are stored in localStorage.

You can sign out at any time from the account panel.

## 7. Data retention

Local data remains in the browser until you delete or reset it using the available application functions.

Cloud data is retained while the account is active or until account deletion is requested. You can change your password or permanently delete the account and its associated data from the account panel.

## 8. Your rights

Subject to applicable law, you may request:

- access to your personal data;
- correction of your data;
- deletion of your data;
- restriction of processing;
- data portability;
- objection to certain processing.

To exercise these rights, use the contact channel identified below.

## 9. Transfers and third-party providers

The service may use Supabase for authentication and storage. Third-party providers process their own information according to their own privacy policies.

## 10. Security

Row Level Security, use of the public key for browser communication, and keeping administrative keys outside the client are baseline security measures. No electronic method provides absolute guarantees. Use a strong, unique password.

## 11. Children

Pomofree is not specifically intended to collect data from children. If you believe a child's data was processed without an applicable legal basis, use the contact channel below.

## 12. Changes

This policy may be updated when the application or legal requirements change. The date at the top will be updated accordingly.

## 13. Contact

For questions or requests for access or deletion, open a support request in the project repository:

https://github.com/ruben-codes0/pomofree
