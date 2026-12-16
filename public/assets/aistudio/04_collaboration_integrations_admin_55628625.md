============================================================
# PAGE: Allowed email domain
SOURCE_URL: https://docs.eraser.io/allowed-email-domain
ORIGINAL_FILE: allowed-email-domain.md
============================================================

# Allowed email domain

![](/assets/68eeeb4-image.png)

The **allowed email domain** setting can be accessed from the [Team Members page](https://app.eraser.io/dashboard/all?settings=members). When turned on, anyone with the team email domain can automatically join the team. 

The allowed email domain is set to that of the original team creator. If you'd like to change the allowed email domain please contact [hello@tryeraser.com](mailto:hello@tryeraser.com).

============================================================
# PAGE: Billing
SOURCE_URL: https://docs.eraser.io/billing
ORIGINAL_FILE: billing.md
============================================================

# Billing

## Billing Frequency

We offer **monthly** and **annual** billing. You can switch billing frequency by going to the [Billing and Plans page](https://app.eraser.io/dashboard/all?settings=plans) and selecting "Manage billing", then "Update plan".

### Monthly Billing

You will be charged on a monthly basis for the number of members (including admins) on your team.

If you add members during the month, a pro-rated amount will be added to the next monthly bill.

If you remove members during the month, a pro-rated credit for unused time will be applied to your account.

### Annual Billing

You will be charged for the whole subscription year for the number of members you have at the time of purchase.

If you add members during the year, we will bill a pro-rated amount that will be charged at the end of the month.

If you remove members during the year, a pro-rated credit for unused time will be applied to your account.

## Managing Billing

You can manage billing by going to the [Billing and Plans page](https://app.eraser.io/dashboard/all?settings=plans) and selecting "Billing and Invoices".

![](/assets/35662f6563c62e75c5966642fd758a2c637259fe661b8f5b09894db6ee845392-image.png)

On that page, you can:

* Change billing frequency
* Update payment method
* Update billing information
* Download past invoices
* Cancel plan

============================================================
# PAGE: Comments
SOURCE_URL: https://docs.eraser.io/comments
ORIGINAL_FILE: comments.md
============================================================

# Comments

Comments are a great way to deliver feedback without making direct edits. Comments can be created on both the **Canvas** and **Document**.

Note that a user must be logged in to leave a comment.

## Comments on the canvas

### Creating a comment on the canvas

Comments can be created anywhere on the canvas. 

1. Click on the comment button in the canvas tool bar (or press `C`).
2. Click anywhere on the canvas where you want to create a comment.
3. Type a comment and click on the blue create comment button (or press `Cmd/Ctrl + Return`).

<Figure src="/assets/video/eb9eb82-creating-canvas-comment.mp4" alt="Placing a comment on the canvas and typing into it." width="600px" border video />

Another way to create a comment is to select a canvas element and click on the comment button in the bottom property bar (or press `Cmd/Ctrl + Shift + M`).

### Moving a comment on the canvas

A comment can be moved simply by dragging the comment bubble to a new location.

<Figure src="/assets/video/ec478e9-moving-canvas-comment.mp4" alt="Dragging a comment to a new position on the canvas." width="600px" border video />

### Attaching a comment to a canvas element

A comment can be attached to a canvas element (e.g. shapes, diagrams, text) by either:

* Creating a comment on top of a canvas element OR
* Moving an existing comment on top of a canvas element

When a comment is attached to a canvas element, the comment will move with it when the element is moved.

<Figure src="/assets/video/779743f-attaching-canvas-comment.mp4" alt="Attaching a comment to a canvas element so the two move together." width="600px" border video />

## Comments on the document

### Creating a comment on the document

Comments can be created on any text selection on the document.

1. Highlight text using the cursor or keyboard.
2. Click on the comment button in the right margins of the selected text (or press `Cmd/Ctrl + Shift + M`).
3. Type a comment and click on the blue create comment button (or press `Cmd/Ctrl + Return`).

<Figure src="/assets/video/bf320c8-creating-document-comment.mp4" alt="Selecting text in a document and adding a comment to it." width="700px" border video />

## Managing comments

### Resolving comments

A comment thread can be resolved by clicking on the 3-dot menu and selecting "Resolve Thread" (or pressing `Option/Alt + R`).

### Deleting comments

A comment thread can be deleted by clicking on the 3-dot menu and selecting "Delete Thread" (or pressing `Option/Alt + D`).

### Hiding comments

If you'd like to toggle the visibility of all comments (show comments / hide comments), you can click on the "Toggle comments" button in the header (or press `Ctrl/Alt + C`).

<Figure src="/assets/video/0728057-toggling-comments.mp4" alt="Hiding and showing comments with the toggle in the header." width="600px" border video />

## Mentioning collaborators

You can mention collaborators in comments. You can read more about [mentioning here](/mentions).

============================================================
# PAGE: Connecting Ardoq
SOURCE_URL: https://docs.eraser.io/connecting-ardoq
ORIGINAL_FILE: connecting-ardoq.md
============================================================

# Connecting Ardoq

Connect Ardoq so Eraser can draw architecture diagrams from the components and references in the workspaces you choose. Eraser reads Ardoq with an API token that has read access only.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser – keep that tab open, since you'll paste the token into it.

## Quick overview

1. Create a read-only API token ([how-to](/connecting-ardoq#1-create-a-read-only-api-token))
2. Enter the connection details ([how-to](/connecting-ardoq#2-enter-the-connection-details))
3. Pick the workspaces to import ([how-to](/connecting-ardoq#3-pick-the-workspaces-to-import))

If your Ardoq organization restricts API access by IP address, read [IP allowlisting](/connecting-ardoq#ip-allowlisting) first.

## What Eraser gets access to

Eraser reads the components, references, and fields in the workspaces you pick. When a reference points into a workspace you didn't pick, Eraser reads the component at the other end too, so the relationship isn't lost. Eraser never writes to Ardoq.

The token is stored encrypted and is never sent to AI.

## IP allowlisting

Ardoq can limit API access to a list of IP addresses. To find out whether yours does, ask an Ardoq admin to check **Preferences → Access control → IP allowlisting**.

With allowlisting on, Ardoq turns Eraser away before it looks at the token. Eraser shows "Authentication check failed (HTTP 401)", and a new token won't help.

Eraser's shared cloud, `app.eraser.io`, doesn't call Ardoq from a fixed address, so there is nothing to add to the list. A dedicated, single-tenant Eraser instance calls from one fixed address, which your Ardoq admin can then allow. To set one up, email **[hello@eraser.io](mailto:hello@eraser.io)**.

An Ardoq export [uploaded as a file](/uploading-files) works without any network change.

## 1. Create a read-only API token

<Callout kind="warning" title="Required role">
The token acts as the Ardoq user it belongs to. Create it for a user with the **Reader** role on the workspaces you want to import.
</Callout>

In Ardoq, open the organization menu and choose **My Account → API Tokens**, then **Create token**. Copy the token: it starts with `adq_` and is 36 characters long.

To keep the connection independent of one person's account, use an Ardoq service account instead: create one under **Preferences → Access control → Service accounts** with a read-only role, and copy its token.

Then note your organization label, from **Organization Settings → Settings** in the organization menu. It is usually different from the organization's display name.

<Callout kind="note">
Ardoq expires tokens that go unused for 60 days. Eraser uses the token on every scan; if it does expire, choose **Reconnect** and paste a new one.
</Callout>

## 2. Enter the connection details

Open **Settings → Data Sources** and pick **Ardoq** – from the list of data sources, or from **Add connection** once one is connected.

Enter the connection details:

* **Ardoq host** – the host in your browser's address bar when you're signed in to Ardoq: `app.ardoq.com`, or your organization's own, such as `pulsequeue.us.ardoq.com`.
* **Organization label** – the label from step 1, not the display name.
* **API token** – the token only, with nothing before or after it.

<Figure src="/assets/data-sources-ardoq-connect-pane.png" alt="The Connect Ardoq form in Eraser, with the host, organization label, and token filled in" border />

Choose **Verify and select workspaces**.

## 3. Pick the workspaces to import

Eraser now shows every workspace the token can read. Tick the ones it should import.

<Figure src="/assets/data-sources-ardoq-pick-workspaces.png" alt="The workspace picker in Eraser, listing four Ardoq workspaces" border />

Choose **Connect**, and Eraser runs its first scan.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing its workspaces and when it last synced.

* **Rescan** reads the workspaces again. There is no scheduled background scan – Eraser reads Ardoq when you ask it to.
* **Reconnect** replaces the token, keeping the connection's history.
* **Active** lets Eraser scan the workspaces. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Remove from Eraser** disconnects and forgets the connection.

Removing a connection does not change anything in Ardoq. To revoke access completely, also delete the token.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Use app.ardoq.com or your organization's custom ardoq.com host | The host isn't an Ardoq address. Enter `app.ardoq.com`, or the host in your browser when you're signed in to Ardoq. |
| This token belongs to the Ardoq organization … | The organization label doesn't match the token. Use the label from **Organization Settings → Settings** in Ardoq. |
| Authentication check failed (HTTP 401) | Ardoq refused the request. Either it rejected the token – deleted, regenerated, unused for 60 days, or the pasted value isn't the token – or your Ardoq organization restricts API access by IP address. For the first, create a new token as in [step 1](/connecting-ardoq#1-create-a-read-only-api-token) and paste it, with **Reconnect** if the connection already exists. For the second, no token will work: see [IP allowlisting](/connecting-ardoq#ip-allowlisting). |
| An Ardoq workspace context could not be read | A selected workspace was deleted, or the token's user lost access to it. Restore the access; otherwise, remove the connection and connect again without that workspace. |
| Ardoq inventory exceeded … rows | The selected workspaces hold too much to import at once. Select fewer workspaces. |

============================================================
# PAGE: Connecting AWS
SOURCE_URL: https://docs.eraser.io/connecting-aws
ORIGINAL_FILE: connecting-aws.md
============================================================

# Connecting AWS

Connect an AWS account, or an entire AWS organization, so Eraser can draw architecture diagrams from the infrastructure you actually have deployed. Eraser reads your account through an IAM role you create yourself, and that role holds nothing but AWS's read-only `SecurityAudit` policy.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser – keep that tab open, since you'll return to it to paste values from the AWS console.

## Quick overview

**Connecting a single account**

1. Launch the CloudFormation stack ([how-to](/connecting-aws#1-launch-the-cloudformation-stack))
2. Paste the Role ARN back into Eraser ([how-to](/connecting-aws#2-paste-the-role-arn))
3. Pick the accounts to import ([how-to](/connecting-aws#pick-the-accounts-to-import))

**Connecting an AWS organization**

1. Enable trusted access for StackSets ([how-to](/connecting-aws#1-enable-trusted-access))
2. Paste your organization root ID ([how-to](/connecting-aws#2-paste-your-organization-root-id))
3. Launch the stack in the management account ([how-to](/connecting-aws#3-launch-the-stack-in-the-management-account))
4. Paste the Role ARN back into Eraser ([how-to](/connecting-aws#4-paste-the-role-arn))
5. Pick the accounts to import ([how-to](/connecting-aws#pick-the-accounts-to-import))

## What Eraser gets access to

The CloudFormation stack creates one IAM role, `EraserCloudConnector`, and attaches AWS's managed **SecurityAudit** policy to it. That policy permits configuration metadata only – it does not grant access to the contents of your S3 objects, databases, or secrets.

No credentials are exchanged. Eraser assumes the role, and AWS issues a short-lived token each time.

Eraser checks the role before it accepts the connection, and refuses anything broader: a role holding any policy beyond `SecurityAudit` is rejected.

## Choose a scope

Open **Settings → Data Sources** and pick **AWS** – from the list of data sources, or from **Add connection** once one is connected. The first thing the form asks for is how much you want Eraser to see.

<Figure src="/assets/cloud-aws-connect-pane.png" alt="The Connect AWS form in Eraser, with Single account selected" border />

* **Single account** creates a read-only role in one account.
* **Multiple accounts** creates the same role across an AWS organization, including accounts that join later.

The steps differ from here, so follow the section that matches your choice.

## Connecting a single account

<Callout kind="warning" title="Required role">
Someone who can create IAM roles via CloudFormation in the target AWS account needs to perform the below.
</Callout>

### 1. Launch the CloudFormation stack

Choose **Launch stack in AWS**. The button opens CloudFormation's quick-create page in your own console, in the account you are signed in to, with the template and the External ID already filled in.

Tick the IAM acknowledgement at the bottom, then choose **Create stack**.

<Figure src="/assets/cloud-aws-quick-create-single.png" alt="The CloudFormation quick create stack page, with the Eraser template pre-filled" border />

### 2. Paste the Role ARN

Creating the stack takes about a minute. Once it finishes, open the stack's **Outputs** tab and copy the **RoleARN** value.

<Figure src="/assets/cloud-aws-outputs-single.png" alt="The stack Outputs tab, with the RoleARN value highlighted" border />

Paste it into the **Role ARN** field in [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources) and choose **Continue**.

## Connecting an AWS organization

Connecting at the organization level installs the same read-only role into every member account, so one setup covers your whole estate – including accounts created after you connect.

<Callout kind="warning" title="Required role">
Steps 1 to 3 are performed in the organization's **management account**, by someone who can enable trusted access and create StackSets.
</Callout>

### 1. Enable trusted access

In the management account, open **CloudFormation → StackSets** and choose **Activate trusted access** in the banner at the top. This is what lets StackSets deploy across the organization.

<Figure src="/assets/cloud-aws-stacksets-trusted-access.png" alt="The CloudFormation StackSets page showing the Activate trusted access banner" border />

No banner? It's already enabled – skip this step.

### 2. Paste your organization root ID

Open the AWS Organizations console and copy the ID beside **Root** at the top of the account list. It starts with `r-`.

<Figure src="/assets/cloud-aws-organizations-root-id.png" alt="The AWS Organizations console with the root ID highlighted" border />

Paste it into the **Organization root ID** field in Eraser.

<Callout kind="note">
The organization ID and the root ID sit next to each other and look alike. Eraser needs the **root** ID, which starts with `r-` – not the organization ID, which starts with `o-`.
</Callout>

### 3. Launch the stack in the management account

Still in the management account, choose **Launch stack in AWS**. Every field arrives pre-filled, including the root ID you just pasted.

Tick the IAM acknowledgement, then choose **Create stack**. The stack creates one read-only role in the management account, plus a StackSet that installs the same role into every member account.

<Figure src="/assets/cloud-aws-quick-create-org.png" alt="The CloudFormation quick create stack page for the organization template" border />

### 4. Paste the Role ARN

Open the stack's **Outputs** tab and copy the **RoleARN** value.

<Figure src="/assets/cloud-aws-outputs-org.png" alt="The organization stack Outputs tab, with the RoleARN value highlighted" border />

Paste it into the **Role ARN** field in Eraser and choose **Continue**.

<Callout kind="note">
The stack in the management account finishes in about a minute, but the StackSet keeps rolling the role out to member accounts for a few minutes after that. If an account is missing from the next step, give it a moment and choose **Refresh list**.
</Callout>

## Pick the accounts to import

Eraser now shows every account the role can see. Tick the ones it should import.

<Figure src="/assets/cloud-aws-pick-accounts.png" alt="The account picker in Eraser, with two of six accounts selected" border />

Choose **Connect**, and Eraser runs its first scan. You can change the selection later with **Edit**.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing the account it covers and when it last synced.

* **Rescan** reads the account again. Do this after you deploy something new, or before generating a diagram that should reflect today's state. There is no scheduled background scan – Eraser reads your account when you ask it to.
* **Active** lets Eraser scan the account. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Edit** changes which accounts the connection imports. The account ID and role ARN can't be changed.
* **Remove from Eraser** disconnects and forgets the account.

Removing a connection does not delete anything in AWS. To revoke access completely, also delete the CloudFormation stack – which is the only thing the setup created.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| That does not look like a role ARN | The pasted value isn't an ARN. Copy the **RoleARN** output from the stack, not the stack ID or the account number. |
| Expected an `EraserCloudConnector` role | The ARN points at some other role in the account. Copy the **RoleARN** from the Eraser stack's Outputs tab. |
| Could not assume that role | Usually the stack is still creating. Wait for it to finish; if it still fails, launch the stack again from Eraser. |
| This role's trust policy does not require the External ID | The `ExternalId` condition is missing from the trust policy. Re-run the CloudFormation stack. |
| The connector role holds policies beyond SecurityAudit | Something attached an extra policy to the role. Eraser refuses write-capable access – detach them and keep only `SecurityAudit`. |
| The role was assumed but could not read the account | The `SecurityAudit` policy is missing or was replaced. Re-run the stack to restore it. |

============================================================
# PAGE: Connecting Azure
SOURCE_URL: https://docs.eraser.io/connecting-azure
ORIGINAL_FILE: connecting-azure.md
============================================================

# Connecting Azure

Connect an Azure subscription, or every subscription in a tenant, so Eraser can draw architecture diagrams from the infrastructure you actually have deployed. Eraser reads your environment through an app registration you create yourself, and that app holds nothing but the built-in **Reader** role.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser – keep that tab open, since you'll return to it to paste values from the Azure portal.

## Quick overview

1. Register the app ([how-to](/connecting-azure#1-register-the-app))
2. Add the federated credential ([how-to](/connecting-azure#2-add-the-federated-credential))
3. Grant the Reader role, on **one subscription** or on **the whole tenant** ([how-to](/connecting-azure#3-grant-the-reader-role))
4. Paste the IDs back into Eraser ([how-to](/connecting-azure#4-paste-the-ids))
5. Pick the subscriptions to import ([how-to](/connecting-azure#5-pick-the-subscriptions-to-import))

Only step 3 changes depending on how much you want Eraser to see. The rest is the same either way.

## What Eraser gets access to

You create an app registration named **Eraser Cloud Connector** and assign it Azure's built-in **Reader** role. Reader grants read access to resource configuration – it does not grant access to the contents of your storage accounts, databases, or key vaults.

No client secret is created – the app uses a **federated credential** instead, and Azure issues a short-lived token at scan time.

Eraser also checks the role assignment before it accepts the connection, and refuses anything broader: an app registration holding more than Reader is rejected.

## Choose a scope

Open **Settings → Data Sources** and pick **Azure** – from the list of data sources, or from **Add connection** once one is connected.

<Figure src="/assets/cloud-azure-connect-pane.png" alt="The Connect Azure form in Eraser, with Single subscription selected" border />

* **Single subscription** grants Reader on one subscription.
* **Multiple subscriptions** grants Reader once on the tenant root management group, which covers every subscription in the tenant – including ones created later.

## 1. Register the app

<Callout kind="warning" title="Required role">
Registering an app requires permission to create app registrations in Microsoft Entra ID.
</Callout>

Choose **Open App registrations in Azure**, then **New registration**. Name it **Eraser Cloud Connector** and choose **Register**.

Keep **Single tenant**, and leave the Redirect URI empty.

<Figure src="/assets/cloud-azure-register-app.png" alt="The Register an application page in Azure, named Eraser Cloud Connector" border />

## 2. Add the federated credential

In the app you just created, open **Manage → Certificates & secrets → Federated credentials → Add credential**, and choose **Other issuer** as the scenario.

Eraser gives you four values to paste:

<Figure src="/assets/cloud-azure-credential-values.png" alt="The four federated credential values in Eraser, each with a Copy button" border />

<Callout kind="warning" title="Replace the pre-filled Audience">
Azure pre-fills **Audience** with its own default. Replace it with the value from Eraser – the connection is refused without it.
</Callout>

Leave **Type** as **Explicit subject identifier**, then choose **Add**.

<Figure src="/assets/cloud-azure-add-credential.png" alt="The Add a credential page in Azure with the four values filled in" border />

## 3. Grant the Reader role

<Callout kind="warning" title="Required role">
Assigning a role needs **Owner** or **User Access Administrator** on the target scope, so this step may be performed by a different person than step 1.
</Callout>

Follow whichever section matches the scope you picked.

### On a single subscription

Choose **Open Subscriptions in Azure** and select the subscription Eraser may read. Open **Access control (IAM) → Add → Add role assignment**.

<Figure src="/assets/cloud-azure-subscription-iam.png" alt="The Access control (IAM) page for a subscription" border />

Pick the **Reader** role and choose **Next**.

<Figure src="/assets/cloud-azure-role-sub.png" alt="The role list with Reader selected" border />

On the **Members** tab, choose **Select members**, search for **Eraser Cloud Connector**, select it, and complete the assignment with **Review + assign**.

<Figure src="/assets/cloud-azure-member-sub.png" alt="The Select members panel with Eraser Cloud Connector selected" border />

Repeat for every subscription Eraser should map. You choose which of them to import in step 5.

### On every subscription in the tenant

One assignment on the tenant root management group covers every subscription beneath it.

Choose **Open Management groups in Azure** and open the **Tenant Root Group**.

<Figure src="/assets/cloud-azure-tenant-root-group.png" alt="The Tenant Root Group overview in Azure" border />

Open **Access control (IAM) → Add → Add role assignment**, pick the **Reader** role, and choose **Next**.

<Figure src="/assets/cloud-azure-role-tenant.png" alt="The role list with Reader selected, scoped to the Tenant Root Group" border />

On the **Members** tab, choose **Select members**, search for **Eraser Cloud Connector**, select it, and complete the assignment with **Review + assign**.

<Figure src="/assets/cloud-azure-member-tenant.png" alt="The Select members panel with Eraser Cloud Connector selected" border />

<Callout kind="note">
Reaching the root management group requires access that a Global Administrator may first need to turn on, using **Elevate access** in Microsoft Entra ID.
</Callout>

## 4. Paste the IDs

Back in **App registrations**, find the app under **All applications** and open it. Its **Overview** page carries both values Eraser needs.

<Figure src="/assets/cloud-azure-app-overview.png" alt="The app registration Overview page showing the Application and Directory IDs" border />

Copy the **Application (client) ID** and the **Directory (tenant) ID** into [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources), then choose **Continue**.

<Figure src="/assets/cloud-azure-paste-ids.png" alt="The Application ID and Tenant ID fields in Eraser" border />

## 5. Pick the subscriptions to import

Eraser now shows every subscription the app registration can see. Tick the ones it should import.

<Figure src="/assets/cloud-azure-pick-subscriptions.png" alt="The subscription picker in Eraser, with three of five subscriptions selected" border />

Choose **Connect**, and Eraser runs its first scan. To add a subscription later, grant the app Reader on it, then use **Edit**.

## Prefer the command line?

The connect form can hand you an equivalent `az` CLI script that performs steps 1 to 3 in Cloud Shell. Look for **Copy the equivalent az CLI script** at the bottom of the form.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, listing the subscriptions it covers and when it last synced.

* **Rescan** reads the tenant again. There is no scheduled background scan – Eraser reads your environment when you ask it to.
* **Active** lets Eraser scan the connection. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Edit** changes which subscriptions the connection imports. The tenant and application IDs can't be changed.
* **Remove from Eraser** disconnects and forgets the connection.

Removing a connection does not delete anything in Azure. To revoke access completely, also delete the app registration and its role assignment.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| The app registration cannot see any subscription | The Reader assignment from step 3 is missing, or it landed on a different scope. Assign Reader to **Eraser Cloud Connector**, then try again. |
| The app registration holds more than the Reader role | Something assigned an extra role. Eraser refuses write-capable access – remove the extra assignment and keep only Reader. |
| Could not connect that tenant | Usually the federated credential. Check that the **Audience** matches the value Eraser gave you, and that **Type** is **Explicit subject identifier**. |

============================================================
# PAGE: Connecting Cisco
SOURCE_URL: https://docs.eraser.io/connecting-cisco
ORIGINAL_FILE: connecting-cisco.md
============================================================

# Connecting Cisco

Connect Cisco Meraki Dashboard or Catalyst Center so Eraser can draw network diagrams from the devices your controller has already discovered and how they are linked. Eraser reads with read-only access, and never starts discovery or changes a device.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser.

## Quick overview

**Connecting Meraki Dashboard**

1. Create a read-only API key ([how-to](/connecting-cisco#1-create-a-read-only-api-key))
2. Enter the API key ([how-to](/connecting-cisco#2-enter-the-api-key))
3. Pick the networks to import ([how-to](/connecting-cisco#3-pick-the-networks-to-import))

**Connecting Catalyst Center**

1. Prepare a read-only user ([how-to](/connecting-cisco#1-prepare-a-read-only-user))
2. Enter the controller details ([how-to](/connecting-cisco#2-enter-the-controller-details))
3. Pick the sites to import ([how-to](/connecting-cisco#3-pick-the-sites-to-import))

## What Eraser gets access to

Eraser reads devices, sites or networks, and the links between devices – nothing else. The API key or password is stored encrypted and is never sent to AI.

## Choose a controller

Open **Settings → Data Sources** and pick **Cisco** – from the list of data sources, or from **Add connection** once one is connected.

<Figure src="/assets/data-sources-cisco-meraki.png" alt="The Connect Cisco Meraki form in Eraser, with Meraki Dashboard selected" border />

* **Meraki Dashboard** connects cloud-managed Meraki networks with an API key.
* **Catalyst Center** connects to your Catalyst Center controller with a username and password.

## Meraki Dashboard

### 1. Create a read-only API key

<Callout kind="warning" title="Required role">
An API key carries the permissions of the Dashboard administrator who creates it. Create it as an administrator with **read-only** access to the organization.
</Callout>

Choose **Open Meraki Dashboard**, then **Organization → API & Webhooks**, and generate an API key. Copy it right away – Dashboard shows it only once.

### 2. Enter the API key

Paste the key into **Dashboard API key** in Eraser and choose **Continue to networks**.

### 3. Pick the networks to import

Eraser now shows every network the key can see. Tick the ones it should import.

<Figure src="/assets/data-sources-cisco-pick-networks.png" alt="The network picker in Eraser, with all four networks selected" border />

Choose **Connect**, and Eraser runs its first scan.

<Callout kind="note">
Eraser draws a network from its link-layer topology, which Meraki builds from its MX appliances and MS switches. A network with only wireless access points has no topology, and is refused.
</Callout>

## Catalyst Center

<Callout kind="note">
Catalyst Center must run release 2.3.7.5, 2.3.7.9, or 3.1.6, and be reachable from Eraser over HTTPS. If your controller is only reachable on a private network, ask your Eraser administrator about private connectivity.
</Callout>

### 1. Prepare a read-only user

<Callout kind="warning" title="Required role">
Someone who can manage users in Catalyst Center needs to perform this step.
</Callout>

Create a Catalyst Center user for Eraser with the built-in **Observer** role.

### 2. Enter the controller details

Choose **Catalyst Center**, then enter the controller's hostname and the user's username and password.

<Figure src="/assets/data-sources-cisco-catalyst.png" alt="The Connect Cisco Catalyst Center form in Eraser, with the controller hostname and username filled in" border />

**CA certificate** is only needed when the controller's certificate is issued by your own certificate authority. Paste the authority's certificate in PEM format.

Choose **Continue to sites**.

### 3. Pick the sites to import

Eraser shows the sites the user can see. Tick the ones it should import – a building includes its floors, and an area includes everything beneath it. Choose **Connect**, and Eraser runs its first scan.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing its networks or sites and when it last synced.

* **Rescan** reads the controller again. There is no scheduled background scan – Eraser reads your network when you ask it to.
* **Reconnect** replaces the API key or password, keeping the connection's history.
* **Active** lets Eraser scan the connection. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Remove from Eraser** disconnects and forgets the connection.

Removing a connection does not change anything in Cisco. To revoke access completely, also revoke the API key or delete the Catalyst Center user.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Authentication check failed (HTTP 401) | The API key or password was rejected. Check it, or choose **Reconnect** to replace it. |
| Meraki returned no topology nodes for the selected network | The network has no MX or MS device, so it has no topology to draw. Leave it out of the selection. |
| Catalyst Center must report a supported release | The controller runs a release Eraser does not support yet. Use 2.3.7.5, 2.3.7.9, or 3.1.6. |
| Certificate verification failed | The controller's certificate isn't trusted. Paste your certificate authority's certificate, and use the hostname on the certificate. |
| Cannot reach the controller | Eraser can't reach Catalyst Center over the network. See the note at the start of [Catalyst Center](/connecting-cisco#catalyst-center). |

============================================================
# PAGE: Connecting Google Cloud
SOURCE_URL: https://docs.eraser.io/connecting-google-cloud
ORIGINAL_FILE: connecting-google-cloud.md
============================================================

# Connecting Google Cloud

Connect a Google Cloud project, or every project under an organization or folder, so Eraser can draw architecture diagrams from the infrastructure you actually have deployed. Eraser reads your projects through a service account you create yourself, and that account holds only read roles.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser – keep that tab open, since you'll return to it to paste values from the Google Cloud console.

## Quick overview

1. Choose the host project ([how-to](/connecting-google-cloud#1-choose-the-host-project))
2. Create the connector service account ([how-to](/connecting-google-cloud#2-create-the-connector-service-account))
3. Grant read access, **per project** or on **an organization or folder** ([how-to](/connecting-google-cloud#3-grant-read-access))
4. Let Eraser use the account ([how-to](/connecting-google-cloud#4-let-eraser-use-the-account))
5. Enable the APIs ([how-to](/connecting-google-cloud#5-enable-the-apis))
6. Pick the projects to import ([how-to](/connecting-google-cloud#6-pick-the-projects-to-import))

Only step 3 changes depending on how much you want Eraser to see. The rest is the same either way.

## What Eraser gets access to

You create a service account and grant it three roles on the projects Eraser should read: **Cloud Asset Viewer**, **Browser**, and **Compute Viewer**. Together they allow listing resources and reading their configuration – they do not grant access to the contents of your buckets, databases, or secrets.

No key file is created. Instead, you grant Eraser's scanner the **Service Account Token Creator** role on the account, and Google Cloud issues a short-lived token at scan time.

Eraser checks the account before it accepts the connection, and refuses anything broader than read access – including write permissions inherited from a folder or the organization.

## Choose a scope

Open **Settings → Data Sources** and pick **GCP** – from the list of data sources, or from **Add connection** once one is connected.

<Figure src="/assets/cloud-gcp-connect-pane.png" alt="The Connect GCP form in Eraser, with Single project selected" border />

* **Single project** grants read access on one project at a time.
* **Multiple projects** grants read access once on an organization or folder, which covers every project beneath it.

## 1. Choose the host project

The host project is where the service account will live. It does not decide what Eraser can read – that is decided by the access you grant in step 3.

Choose **Open Manage resources in Google Cloud**, find the project in the list, and copy its **ID**.

<Figure src="/assets/cloud-gcp-manage-resources.png" alt="The Manage resources page in Google Cloud, listing projects and their IDs" border />

Paste it into the **Host project ID** field in [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources).

## 2. Create the connector service account

<Callout kind="warning" title="Required role">
Steps 2 and 4 need permission to create and manage service accounts in the host project, such as **Service Account Admin**.
</Callout>

Eraser gives you two values for the new account:

<Figure src="/assets/cloud-gcp-sa-values.png" alt="The Name and Account ID values in Eraser, each with a Copy button" border />

Choose **Open Service accounts in Google Cloud**, then **Create service account**. Paste the **Name**, then paste the **Account ID** over the **Service account ID** field.

<Callout kind="warning" title="Overwrite the Service account ID">
The console fills in **Service account ID** automatically from the name. Replace it with the **Account ID** from Eraser – the ID is how Eraser recognizes the account, and the connection is refused without it.
</Callout>

<Figure src="/assets/cloud-gcp-create-service-account.png" alt="The Create service account page in Google Cloud with the name and ID filled in" border />

Choose **Create and close**. Skip the optional **Permissions** and **Principals with access** sections – steps 3 and 4 cover them.

## 3. Grant read access

<Callout kind="warning" title="Required role">
Granting roles needs permission to change IAM policy on the target – **Owner** or **Project IAM Admin** on a project, **Folder IAM Admin** or **Organization Administrator** above that – so this step may be performed by a different person than step 2.
</Callout>

Once the host project ID is in place, Eraser shows the account's full email address:

<Figure src="/assets/cloud-gcp-grant-value.png" alt="The New principals value in Eraser, with a Copy button" border />

Choose **Open the IAM page**. The **resource picker at the top** of that page opens this dialog, listing the organization, its folders, and their projects. Whichever row you pick is the level the grant lands on.

<Figure src="/assets/cloud-gcp-select-resource.png" alt="The Select a resource dialog in Google Cloud, showing the organization, a folder, and its projects" border />

<Callout kind="note">
The IAM page looks identical at every level of the hierarchy. Check the picker before granting – a grant on the wrong project or folder is easy to miss.
</Callout>

Follow whichever section matches the scope you picked.

### On each project

In the picker, choose a project Eraser should read, then choose **Grant access**.

Paste the email under **New principals**, then add three roles: **Cloud Asset Viewer**, **Browser**, and **Compute Viewer**. Choose **Save**.

<Figure src="/assets/cloud-gcp-grant-access-project.png" alt="The Grant access panel for a project, with the three roles added" border />

Repeat for every project Eraser should map. You choose which of them to import in step 6.

### On an organization or folder

In the picker, choose the organization or folder, then choose **Grant access**.

Paste the email under **New principals**, then add the same three roles: **Cloud Asset Viewer**, **Browser**, and **Compute Viewer**. Choose **Save**.

<Figure src="/assets/cloud-gcp-grant-access-folder.png" alt="The Grant access panel for a folder, with the three roles added" border />

## 4. Let Eraser use the account

Eraser gives you the principal to add:

<Figure src="/assets/cloud-gcp-principal-value.png" alt="The Principal value in Eraser, with a Copy button" border />

Choose **Open Service accounts in Google Cloud**, open the connector account, and select its **Principals with access** tab.

<Figure src="/assets/cloud-gcp-principals-with-access.png" alt="The Principals with access tab of the connector service account" border />

<Callout kind="note">
This is a different tab from **Permissions**. Permissions lists what the account can read; Principals with access lists who may use it. Older consoles label this tab **Permissions** as well – it is the one that offers **Grant access**.
</Callout>

Choose **Grant access**, paste the principal, and add one role: **Service Account Token Creator**. Choose **Save**.

<Figure src="/assets/cloud-gcp-grant-token-creator.png" alt="The Grant access panel for the service account, with Service Account Token Creator selected" border />

## 5. Enable the APIs

Eraser reads project inventory through two APIs that must be enabled in the host project: the **Cloud Asset API** and the **Cloud Resource Manager API**.

<Figure src="/assets/cloud-gcp-enable-apis.png" alt="The Enable the APIs step in Eraser, with a button for each API" border />

Each button opens that API's page in the host project. Choose **Enable** on each, then return to Eraser and choose **Continue**.

## 6. Pick the projects to import

Eraser now shows every project the connector account can see. Tick the ones it should import.

<Figure src="/assets/cloud-gcp-pick-projects.png" alt="The project picker in Eraser, with all three projects selected" border />

Choose **Connect**, and Eraser runs its first scan. To add a project later, grant the service account access to it, then use **Edit**.

## Prefer the command line?

The connect form can hand you an equivalent `gcloud` script that performs steps 2 to 5 in Cloud Shell. Look for **Copy the equivalent gcloud script** at the bottom of the form.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, listing the projects it covers and when it last synced.

* **Rescan** reads the projects again. There is no scheduled background scan – Eraser reads your environment when you ask it to.
* **Active** lets Eraser scan the connection. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Edit** changes which projects the connection imports. The host project can't be changed.
* **Remove from Eraser** disconnects and forgets the connection.

Removing a connection does not delete anything in Google Cloud. To revoke access completely, also delete the connector service account.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Could not authenticate to Google Cloud | Usually step 4. Check that the **Service Account Token Creator** grant is on the connector account's **Principals with access** tab, and that the account's ID matches the one Eraser gave you. |
| The connector service account cannot see any project | The step 3 grant is missing, or it landed on a different resource. Grant **Cloud Asset Viewer**, **Browser**, and **Compute Viewer** on the projects Eraser should read. |
| The connector service account cannot read the project inventory | **Cloud Asset Viewer** is missing on that project. Add it, as in step 3. |
| The Cloud Asset API is not enabled in that project | Enable it from step 5, then try again. |
| The Cloud Resource Manager API is not enabled in the host project | Enable it from step 5, then try again. |
| The connector service account holds write permissions | Something granted a write role – Editor, Owner, or similar – directly or through a folder or the organization. Eraser refuses write-capable access. Remove it and keep only the three read roles. |

============================================================
# PAGE: Connecting OrbusInfinity
SOURCE_URL: https://docs.eraser.io/connecting-orbusinfinity
ORIGINAL_FILE: connecting-orbusinfinity.md
============================================================

# Connecting OrbusInfinity

Connect OrbusInfinity so Eraser can draw architecture diagrams from the objects and relationships in your tenant. You sign in to OrbusInfinity from Eraser, and Eraser reads with your access – it never writes to the repository.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser.

<Callout kind="note" title="Availability">
Signing in to OrbusInfinity has to be set up for your Eraser deployment. If **Set up OrbusInfinity** is unavailable, ask your Eraser administrator.
</Callout>

## Quick overview

1. Choose your tenant ([how-to](/connecting-orbusinfinity#1-choose-your-tenant))
2. Sign in to OrbusInfinity ([how-to](/connecting-orbusinfinity#2-sign-in-to-orbusinfinity))
3. Connect the inventory ([how-to](/connecting-orbusinfinity#3-connect-the-inventory))

## What Eraser gets access to

Eraser reads objects and their relationships through the OrbusInfinity API, as the user who signs in – so it sees exactly what that user can see. Use an account with read access to the objects you want to import.

The sign-in is stored encrypted and is never sent to AI.

## 1. Choose your tenant

Open **Settings → Data Sources** and pick **OrbusInfinity** – from the list of data sources, or from **Add connection** once one is connected. Enter your tenant's API host, such as `pulsequeue-api.orbusinfinity.com`.

<Figure src="/assets/data-sources-orbus-connect-pane.png" alt="The Connect OrbusInfinity form in Eraser, with the API host filled in" border />

## 2. Sign in to OrbusInfinity

Choose **Sign in to OrbusInfinity** and complete the sign-in in the pop-up window. If nothing opens, allow pop-ups for Eraser and try again.

## 3. Connect the inventory

Eraser imports every object your account can read. To narrow it, add an **Object filter** – an OData filter expression, such as `ModelId eq <model id>`. Relationships follow the objects they connect.

Choose **Verify and connect**, and Eraser runs its first scan.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing the tenant and when it last synced.

* **Rescan** reads the tenant again. There is no scheduled background scan – Eraser reads OrbusInfinity when you ask it to.
* **Reconnect** signs in to OrbusInfinity again, keeping the connection's history. Use it when the sign-in expires.
* **Active** lets Eraser scan the tenant. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Remove from Eraser** disconnects and forgets the connection.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Ask your Eraser administrator to configure the OrbusInfinity OAuth client | Signing in to OrbusInfinity isn't set up for this Eraser deployment yet. |
| Use the tenant API host ending in .orbusinfinity.com | Enter your tenant's API host, such as `pulsequeue-api.orbusinfinity.com`. |
| Allow pop-ups for this site, then sign in again | The browser blocked the sign-in window. Allow pop-ups for Eraser. |
| The OrbusInfinity login expired and cannot be renewed | Choose **Reconnect** and sign in again. |
| This filter matches … objects, above the limit | The filter imports too much at once. Narrow it. |

============================================================
# PAGE: Connecting ServiceNow
SOURCE_URL: https://docs.eraser.io/connecting-servicenow
ORIGINAL_FILE: connecting-servicenow.md
============================================================

# Connecting ServiceNow

Connect a ServiceNow instance so Eraser can draw architecture diagrams from the configuration items (CIs) and relationships in your CMDB. Eraser reads the instance as an integration user you create yourself, and that user holds only read roles.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser – keep that tab open, since you'll return to it to copy values into ServiceNow.

## Quick overview

1. Enter your instance ([how-to](/connecting-servicenow#1-enter-your-instance))
2. Create the integration user ([how-to](/connecting-servicenow#2-create-the-integration-user))
3. Configure OIDC ([how-to](/connecting-servicenow#3-configure-oidc))
4. Connect the instance ([how-to](/connecting-servicenow#4-connect-the-instance))

## What Eraser gets access to

The integration user holds three roles: **sn_cmdb_user**, **service_viewer**, and **snc_read_only**. Together they allow reading configuration items, their relationships, and the application services they belong to – nothing else.

No password or API key is exchanged. Eraser signs in with a short-lived token, and your instance accepts it only because of the OIDC provider you set up for your team in step 3. A token issued for any other Eraser team is refused.

Eraser checks the user's roles before it accepts the connection and before every scan, and refuses anything broader: a user holding any other role is rejected.

## 1. Enter your instance

Open **Settings → Data Sources** and pick **ServiceNow** – from the list of data sources, or from **Add connection** once one is connected. Enter your instance's hostname, such as `pulsequeue.service-now.com`. The buttons in the next two steps open pages on that instance.

<Figure src="/assets/data-sources-servicenow-connect-pane.png" alt="The Connect ServiceNow form in Eraser, with the instance hostname filled in" border />

## 2. Create the integration user

<Callout kind="warning" title="Required role">
Steps 2 and 3 are performed in ServiceNow by someone with the **admin** role.
</Callout>

Choose **Open a new user in ServiceNow** and create a user with the **Email** Eraser shows and **Web service access only** ticked. The form usually opens with both already filled in. Choose **Submit**.

Open the new user and add three roles on its **Roles** tab: **sn_cmdb_user**, **service_viewer**, and **snc_read_only**.

<Callout kind="note">
Eraser confirms the access is read-only by reading the user's own role assignments. If your instance restricts the `sys_user_has_role` table, let the user read its own rows.
</Callout>

## 3. Configure OIDC

Eraser gives you the audience your instance should accept:

<Figure src="/assets/data-sources-servicenow-oidc.png" alt="The Audience value in Eraser, with a Copy button" border />

Choose **Open Application Registry in ServiceNow**, then **New** and **Configure an OIDC provider to verify ID tokens**. Set **Client ID** to the **Audience** from Eraser.

For its OIDC provider configuration, use the metadata URL `https://accounts.google.com/.well-known/openid-configuration`, map the `email` claim to the user's **Email** field, and turn off JTI verification – Eraser's tokens don't carry a JTI claim.

## 4. Connect the instance

Back in Eraser, you can add a **Filter**: a ServiceNow encoded query that limits which CIs are imported, such as `sys_class_name=cmdb_ci_server`. Leave it empty to import every CI the user can read. Retired CIs are always skipped.

Choose **Verify and connect**, and Eraser runs its first scan.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing the instance and when it last synced.

* **Rescan** reads the CMDB again. There is no scheduled background scan – Eraser reads your instance when you ask it to.
* **Active** lets Eraser scan the instance. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Reconnect** checks the setup again after you fix it in ServiceNow, keeping the connection's history.
* **Remove from Eraser** disconnects and forgets the instance.

Removing a connection does not change anything in ServiceNow. To revoke access completely, also deactivate the integration user.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Use the instance hostname ending in .service-now.com | Enter the instance's own hostname, such as `pulsequeue.service-now.com`. |
| Authentication check failed (HTTP 401) | The instance refused Eraser's token. Check the OIDC provider from step 3: the Client ID, the `email` to **Email** mapping, and that JTI verification is off. |
| Map the scanner email to exactly one active, web-service-only integration user | No user has the email from step 2, more than one does, or the user is inactive or not web-service-only. |
| ServiceNow accepted a token for another audience | The OIDC provider accepts tokens meant for other teams. Set its Client ID to the **Audience** Eraser shows. |
| … denied access to sys_user_has_role (HTTP 403) | The user can't read its own role assignments. Allow it, as in step 2. |
| Cannot verify read-only access | The user holds a role beyond the three read roles, or is missing one of them. |

============================================================
# PAGE: Connecting VMware
SOURCE_URL: https://docs.eraser.io/connecting-vmware
ORIGINAL_FILE: connecting-vmware.md
============================================================

# Connecting VMware

Connect VMware so Eraser can draw architecture diagrams of your virtual machines, hosts, clusters, and datastores. Upload an inventory export, or let Eraser read vCenter directly through an account that holds only vCenter's **Read-only** role.

Everything below starts from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** in Eraser.

## Quick overview

**Uploading a CSV**

1. Name the environment and upload the file ([how-to](/connecting-vmware#uploading-a-csv))

**Connecting to vCenter**

1. Create a read-only account ([how-to](/connecting-vmware#1-create-a-read-only-account))
2. Connect your vCenters ([how-to](/connecting-vmware#2-connect-your-vcenters))

## What Eraser gets access to

**A CSV upload** gives Eraser only what is in the file. Nothing connects to your environment.

**A vCenter connection** reads inventory through an account you create, holding vCenter's built-in **Read-only** role. Eraser checks the account's privileges before it accepts the connection and before every scan, and refuses an account that can change anything. The password is stored encrypted and is never sent to AI.

## Choose a source

Open **Settings → Data Sources** and pick **VMware** – from the list of data sources, or from **Add connection** once one is connected.

<Figure src="/assets/data-sources-vmware-connect-pane.png" alt="The Connect VMware form in Eraser, with CSV upload selected" border />

* **CSV upload** imports an inventory file, such as an RVTools **vInfo** export.
* **Live connection** reads vCenter directly, so scans pick up changes without a new export.

## Uploading a CSV

Name the environment, then drop the file onto the upload area or **browse** for it. Use a CSV or TSV saved as UTF-8, with one row per VM – up to 50,000 VMs and 10 MB. An RVTools **vInfo** export works as is; to build a file by hand, start from the template linked below the upload area.

Choose **Upload and scan**.

### Supported columns

Every row needs a VM name. Eraser reads the columns below, matching names regardless of capitalization, spaces, and punctuation. Any other column is kept as a custom attribute of the VM, except columns named like secrets or free-text notes, which are skipped.

| Field | Column names |
|---|---|
| VM name | VM, Name, VM Name |
| Instance UUID | UUID, Instance UUID, VM Instance UUID |
| BIOS UUID | VM UUID, BIOS UUID |
| Managed object ID | VM ID, MOID, MoRef, Managed Object ID |
| vCenter | vCenter, vCenter Server, VI SDK Server |
| Power state | Powerstate, Power State, Status |
| Configured OS | OS according to the configuration file, Configured OS, Guest OS, OS |
| VMware Tools OS | OS according to the VMware Tools, Tools OS, Reported OS |
| Primary IP address | Primary IP Address |
| IP addresses | IP Address, IP Addresses, IPs |
| CPUs | CPUs, CPU, vCPUs, CPU Count, Num CPUs |
| Memory (MB) | Memory, Memory MB, Memory MiB, Memory Size MB |
| NICs | NICs, NIC Count, Num Ethernet Cards |
| Disks | Disks, Disk Count, Num Virtual Disks |
| Template | Template, Is Template |
| Datacenter | Datacenter, Data Center |
| Cluster | Cluster, Cluster Name |
| Host | Host, ESXi Host, Host Name |
| Folder | Folder, VM Folder, Folder Path |
| Resource pool | Resource Pool, Resourcepool |
| vApp | vApp, vApp Name |
| Collected at | Collected At, Inventory Collected At, Collection Timestamp |

## Connecting to vCenter

<Callout kind="note">
Eraser connects to vCenter 6.5 or later over HTTPS, so vCenter must be reachable from Eraser. If yours is only reachable on a private network, upload a CSV export instead, or ask your Eraser administrator about private connectivity.
</Callout>

### 1. Create a read-only account

<Callout kind="warning" title="Required role">
Someone who can manage users and permissions in vCenter needs to perform this step.
</Callout>

Create a user for Eraser, then assign it the built-in **Read-only** role at the top of the vCenter inventory, with **Propagate to children** ticked. Use the same account on every vCenter if you can.

### 2. Connect your vCenters

Choose **Live connection**, name the environment, and enter each vCenter's hostname on its own line, with the account's username and password.

<Figure src="/assets/data-sources-vmware-vcenter.png" alt="The vCenter connection form in Eraser, with two vCenters and a shared username" border />

* **Shared CA certificate** is only needed when vCenter's certificate is issued by your own certificate authority. Paste the authority's certificate in PEM format.
* **Use different credentials for …** sets a separate account, or certificate, for one vCenter.
* **Include VMware tags** also reads the vSphere tags on each object, such as an Environment or Owner tag, so diagrams can group by them.

Choose **Connect and scan**.

## After connecting

Each connection appears in **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, showing its vCenters and when it last synced.

* **Replace upload** imports a new CSV in place of the current one. It replaces the whole environment, every vCenter included; if the new file fails, the previous inventory stays.
* **Rescan** reads vCenter again, for a live connection. There is no scheduled background scan – Eraser reads vCenter when you ask it to.
* **Reconnect** replaces the credentials of a live connection, keeping its history.
* **Active** lets Eraser scan the environment. **Inactive** stops scanning; its [model](/models) keeps the last scan.
* **Remove from Eraser** disconnects and forgets the environment.

Removing a connection does not change anything in vCenter. To revoke access completely, also delete the account Eraser used.


## Troubleshooting

| What Eraser says | What it means |
|---|---|
| Malformed CSV or missing VM name column | The file has no **VM**, **Name**, or **VM Name** column, or its rows don't split cleanly. Quote cells that contain the delimiter or line breaks. |
| Save the inventory as a UTF-8 CSV | The file is an Excel workbook or uses another encoding. Export it as CSV (UTF-8). |
| Row …: duplicate VM identity | Two rows describe the same VM. Remove the duplicate, or give the VMs distinct UUIDs or VM IDs. |
| Upload between 1 and 50,000 VM records | The file is empty or too large. Split it into separate environments. |
| The vCenter account must hold only the built-in Read-only privileges | The account can change something in vCenter. Assign it the **Read-only** role, as in step 1. |
| vCenter authentication failed | The username or password is wrong. Check them, or set different credentials for that vCenter. |
| Certificate verification failed | vCenter's certificate isn't trusted. Paste your certificate authority's certificate, and use the hostname on the certificate. |
| Cannot reach the controller | Eraser can't reach vCenter over the network. See the note at the start of [Connecting to vCenter](/connecting-vmware#connecting-to-vcenter). |

============================================================
# PAGE: Data sources
SOURCE_URL: https://docs.eraser.io/data-sources
ORIGINAL_FILE: data-sources.md
============================================================

# Data sources

Connect a data source and Eraser draws architecture diagrams from what you actually run, not from a description of what should be there. There are three steps to it.

## 1. Connect

Open **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** and choose what to connect.

<Figure src="/assets/data-sources-picker.png" alt="The Data Sources pane in Eraser, listing the data sources you can connect" border />

Each data source has its own walkthrough:

* [Connecting AWS](/connecting-aws) – an account, or an organization
* [Connecting Azure](/connecting-azure) – a subscription, or a whole tenant
* [Connecting Google Cloud](/connecting-google-cloud) – a project, or an organization or folder
* [Connecting ServiceNow](/connecting-servicenow) – configuration items and their relationships
* [Connecting VMware](/connecting-vmware) – a CSV export, or a live vCenter connection
* [Connecting Cisco](/connecting-cisco) – Meraki Dashboard or Catalyst Center
* [Connecting Ardoq](/connecting-ardoq) – components and references from your workspaces
* [Connecting OrbusInfinity](/connecting-orbusinfinity) – objects and relationships from your tenant
* [Uploading files](/uploading-files) – a JSON, CSV, Excel, YAML or XML file

Every connection is read-only, and only team admins can add one. Once connected, it's available to everyone on the team.

## 2. Scan

Eraser reads the data source and builds a [model](/models) – an inventory of what it holds and how it connects. The first scan runs when you connect; after that, scans run on demand from **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)**, and each one updates the model.

## 3. Diagram

Reference the data source's model in AI chat and ask for what you want – a VPC, an application service, a site's network, the whole estate. See [Cloud diagrams](/cloud-diagrams). Or build a [map](/creating-a-map) from it.

============================================================
# PAGE: Deleting account
SOURCE_URL: https://docs.eraser.io/deleting-account
ORIGINAL_FILE: deleting-account.md
============================================================

# Deleting account

You're able to delete your account from the [profile page](https://app.eraser.io/dashboard/all?settings=profile).

Keep in mind that:

* If you are the only user on any teams, the teams and the associated files will be deleted as well.
* It is not possible to delete your account if you have an active paid subscription. You must cancel your subscription first.

<Figure src="/assets/b69849b581470a4315bde4afd50ae6602054a37e6cd5ffcd1aa0afce9da41452-image.png" alt="" border />

============================================================
# PAGE: Discounts
SOURCE_URL: https://docs.eraser.io/discounts
ORIGINAL_FILE: discounts.md
============================================================

# Discounts

### Education and non-profit discount

Discounts are available to education and non-profit users. 

Please fill out [this form](https://airtable.com/appqsnG28AIULptZX/pagmT59c9Aa4YWmL1/form) to request a discount.

============================================================
# PAGE: Managing members
SOURCE_URL: https://docs.eraser.io/managing-users
ORIGINAL_FILE: managing-users.md
============================================================

# Managing members

A team has 3 types of users – admins, members, and guests.

## Member

**Members have full access to all files that belong to a team**. Whatever you see on your dashboard, you can expect all other team members to see the same.

The exception is [private files](/private-files).

### Adding a member

![](/assets/43d4515-image.png)

You can add a member on the [Team Members page](https://app.eraser.io/dashboard/all/?settings=members). There are two ways to add a member to a team:

1. **Send an invite email**: send invite emails to specific individuals.
2. **Share an invite link**: anyone who clicks on this link will be able to join this team.

### Removing a member

![](/assets/6b6b232-image.png)

You can remove a member by clicking on the dropdown next to their name on the [Team Members page](https://app.eraser.io/dashboard/all/?settings=members).

## Admin

Admins are the only users that can:

* Upgrade members to admins
* Downgrade admins to members
* Remove members from the team
* Enable email domain-based auto-join
* Enable team join link
* Make changes to an existing paid plan
* Change the team name

An admin can make changes to their own or other users' admin user status on the [Team Members page](https://app.eraser.io/dashboard/all/?settings=members).

## Guests

Guests are users that have full access – read, write, comment – to a specific file on a file-by-file basis. Guests are **free of charge** on all plans and teams are allowed to invite unlimited guests.

You can add a guest to a file by clicking on the "Share" button and sending an invite email.

<Figure src="/assets/5baf2de-image.png" alt="" width="600px" border />

Link sharing is another way to share individual files with someone. However, link recipients will lose access to the file if the file's link setting is changed or the file is changed to a private file. Guests, on the other hand, will have full file access regardless of any file setting changes.

============================================================
# PAGE: Mentions
SOURCE_URL: https://docs.eraser.io/mentions
ORIGINAL_FILE: mentions.md
============================================================

# Mentions

If you want to call your collaborator's attention to something, you can **mention** them. Creating a mention will send them an **email notification**. You can mention collaborators on the Document, Canvas (coming soon).

1. Press `@` and type the name of your collaborator.
2. Select the person you'd like to mention.

<Figure src="/assets/video/8910aca-at-mention.mp4" alt="Typing an @ mention in a document and picking a person from the list." width="600px" border video />

Mentioning is possible for the following types of users:

* A team member
* A guest to a team file

============================================================
# PAGE: Models
SOURCE_URL: https://docs.eraser.io/models
ORIGINAL_FILE: models.md
============================================================

# Models

A model is the inventory Eraser builds from a [data source](/data-sources) – cloud resources, CMDB configuration items, virtual machines, network devices or architecture components – with their fields and connections. Browse it in Eraser, and use it in AI chat to create diagrams and documents from what you actually run.

## How models are built

A data source's first scan builds a model named after it, and every **Rescan** or [new upload](/uploading-files) updates it. **New Model** opens **Settings → Data Sources** to connect one.

A model's header shows its data source and last scan, and warns when the newest scan didn't reach the model.

<Figure src="/assets/models-list.png" alt="The Models page, listing four models with their data source, record count and last sync" border />

## Browsing

Open **Models** in the sidebar (or press `M`) and pick a model. Narrow it with **Record types** and **Search records**, and sort or filter from any column's menu. Click a record to see its fields and connections.

<Figure src="/assets/models-records.png" alt="A model's records: Azure virtual machines with their type and region, beside the record types to filter by, under a header naming the data source and its last scan" border />

## History

**⋯ → View history** lists each scan and edit that changed the model, and a record's page has a **History** section of its own.

## Using a model in AI chat

In an empty prompt, press `/`, choose **Models**, and pick one – up to five per request. AI chat uses it to create and edit diagrams and documents, such as [cloud diagrams](/cloud-diagrams), dependency maps and inventories, and [Verify](/diagram-verification) checks diagrams against it. A model stays attached for the rest of the chat and costs no extra credits.

[Maps](/maps) are built from models too.

<Figure src="/assets/models-ai-chat-menu.png" alt="The AI chat reference menu open at Models, listing four models" width="300px" border />

## Organization models

Data sources connected in the [Organization Dashboard](/organizations) build models that every team in the organization can use, read-only. They're marked **ORG**.

## Archiving and deleting

**Archive** removes a model from AI chat, and **Restore** brings it back. An archived model can be deleted with **Permanently Delete** – its data source stays connected, but rescanning won't rebuild the model.

Team members (not guests) can archive and delete a team's models. Only organization admins can change organization models.

============================================================
# PAGE: Organizations
SOURCE_URL: https://docs.eraser.io/organizations
ORIGINAL_FILE: organizations.md
============================================================

# Organizations

An **organization** is a top-level container that groups multiple [teams](/teams) under shared administration, billing, and security. Organizations are built for larger companies that run many teams and want to manage them from one place – with centralized user management, a single shared plan, and organization-wide SSO.

<Callout kind="note" title="Availability">
  Only customers on a Business, Business Plus or Enterprise plan can create an organization. To set one up for your company, email **[hello@eraser.io](mailto:hello@eraser.io)** and our team will create it for you.
</Callout>

## How organizations relate to teams

In Eraser, every user and file belongs to a [team](/teams). An organization sits one level above teams: it contains **many teams**, which inherit its default domain and plan. **Organization admins** manage every team, while licensed users belong to one or more teams. This keeps billing, membership, and security centralized while teams stay separate by department or project.

## Roles

| Role            | What they can do                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| **Org admin**   | Access to all teams in the organization and to organization-wide settings – members, billing, and SSO. |
| **Team admin**  | Manage a single team – invite or remove members, and change that team's settings.                      |
| **Team member** | Full read, write, and comment access to all files belonging to their team.                             |

## What you can manage at the organization level

Organization admins manage everything from the **Organization Dashboard** (`/organization/dashboard`), which includes:

### Teams

See every team in the organization at a glance – name, member count, latest activity, and assigned SSO.

<Figure src="/assets/organization-teams.png" alt="The Teams page of the Organization Dashboard, with the SSO menu open on one team" border />

You can **create new teams** here (they inherit the organization's default domain). Teams are deleted from their own individual dashboards, not from the organization level.

<Figure src="/assets/organization-create-team.png" alt="The Create New Team dialog, showing the domain the team inherits" width="540px" border />

### Users

Manage who belongs to the organization and their role:

* Promote a licensed user to **organization admin**, or remove the admin role.
* **Remove a user from all teams** in the organization.

<Figure src="/assets/organization-users.png" alt="The Users page, with admins and licensed users listed separately and a user's menu open" border />

### Plans & billing

Organizations share a **single plan across all teams**. From here you can view the current plan and seat usage and manage billing.

### API tokens

Generate [organization API tokens](/reference/api-token#organization-api-tokens) that can call the Eraser API on any team in the organization.

### Git Connect

Connect a Git platform once for every team – see [Organization-wide connections](/connecting-git-repositories#organization-wide-connections).

### Data sources and models

Data sources connected here build [models](/models) that every team can use, read-only.

### Settings

* **Organization information** – name, primary domain, and plan with license usage.
* **SSO / SAML** – enable SAML SSO, configure your identity provider, and manage accepted email domains. Configured SSO tenants can then be assigned to individual teams.

<Figure src="/assets/organization-sso.png" alt="The Authentication section of the organization settings, with SAML SSO configured" width="560px" border />

To change your organization name or plan, contact **[hello@eraser.io](mailto:hello@eraser.io)**.

============================================================
# PAGE: Personal settings
SOURCE_URL: https://docs.eraser.io/personal-settings
ORIGINAL_FILE: personal-settings.md
============================================================

# Personal settings

You can update your personal settings from the [Profile page](https://app.eraser.io/dashboard/all?settings=profile).

![](/assets/a16b6b0-image.png)

You are able to:

* Change your display name
* Change email address (not possible if using Google or Microsoft authentication)
* Change password (not possible if using Google or Microsoft authentication)
* Update profile picture

============================================================
# PAGE: Plans
SOURCE_URL: https://docs.eraser.io/plans
ORIGINAL_FILE: plans.md
============================================================

# Plans

We offer four plans – the **Free Plan**, the **Business Plan**, the **Business Plus Plan** and the **Enterprise Plan**. Detailed list of features and pricing for each plan are on our [pricing page](https://www.eraser.io/pricing).

## Free Plan

The Free Plan is designed for individuals and teams that want to try Eraser. It offers unlimited team members, unlimited guests, and access to all of Eraser's core features. Free Plan teams can:

* Create up to 3 files, canvas or [map](/maps)
* Use up to 3 AI credits
* Access version history up to 7 days

Free Plan teams can't connect Git repositories or [data sources](/data-sources).

## Business Plan

The Business Plan is recommended for small teams using Eraser. It offers unlimited files, private files and 100 monthly AI credits per member. Business Plan teams can connect 1 Git repository and 1 data source, and each [model](/models) can hold up to 1,000 rows.

You can upgrade on the [Plans and Billings page](https://app.eraser.io/dashboard/all?settings=plans).

## Business Plus Plan

The Business Plus Plan is recommended for larger teams and teams at companies with requirements like SAML SSO. It offers everything included in the Business Plan and 250 monthly AI credits per member. Business Plus teams can connect 3 Git repositories and 3 data sources, including data sources that span several accounts, such as an AWS organization, and each model can hold up to 5,000 rows.

Business Plus is billed annually by card, with a minimum of 10 seats. You can upgrade on the [Plans and Billings page](https://app.eraser.io/dashboard/all?settings=plans).

## Enterprise Plan

The Enterprise Plan is for larger organizations that want unlimited AI, Git repositories and data sources, or have advanced needs around flexible deployments like single-tenancy or private cloud, SCIM provisioning, custom invoicing, and dedicated support. If you are interested, please [schedule a call](https://cal.com/team/eraser/eraser-enterprise-plan?source=docs-plans).

## Maps and uploads

Maps count toward the file limit like canvas files, and private maps use private files. Eraser AI uses one AI credit for each view it draws or changes on a map. An [uploaded file](/uploading-files) counts as one data source.

## Starter Plan

The Starter Plan is no longer offered to new teams. Teams already on it keep their plan and can switch between monthly and annual billing.

============================================================
# PAGE: SCIM provisioning
SOURCE_URL: https://docs.eraser.io/scim
ORIGINAL_FILE: scim.md
============================================================

# SCIM provisioning

SCIM provisioning lets your identity provider create, update, and deactivate Eraser accounts, and control team membership and roles from your directory groups. Once it's running, your directory is the source of truth: admins stop sending team invites, and removing someone from the directory removes their Eraser access.

This guide covers **Microsoft Entra ID**.

<Callout kind="note" title="Availability">
SCIM provisioning is only available on the **Enterprise Plan**, and only for organizations that already have **SAML SSO** configured.
</Callout>

## Quick overview

1. Set up SAML SSO for your organization (prerequisite)
2. Enable provisioning in Eraser and copy the SCIM base URL and bearer token
3. Enable SCIM provisioning on MS Entra
4. Add users and groups on Microsoft Entra
5. Turn on and start provisioning
6. Map your directory groups to Eraser teams
7. Verify provisioning is working

## What SCIM controls

Your directory controls whether an Eraser account exists, which teams the person belongs to, whether they are an **Admin** or a **Member** of each, who is an **Organization Admin**, their name and email, and whether their access is active.

It doesn't touch teams with no group mapping, guests, billing, or any content – deactivating a user never deletes their work. The one account SCIM never touches is the admin who set up provisioning – it's marked **Protected** in the Users list and is never removed, demoted, or deactivated.

Sync is one-way, directory → Eraser, so membership changes made inside a managed team are overwritten on the next sync. That's why Eraser locks those teams' membership UI.

## SCIM provisioning via Entra

Entra pushes your users and security groups to Eraser over SCIM, and you map each directory group to an Eraser team and role.

## Prerequisites

SCIM builds on your SSO connection and can't be enabled without it. If you haven't set it up yet, follow [the SSO documentation](/sso) using the **MS Entra** instructions – you'll end up with a non-gallery enterprise application named **Eraser** and SSO enabled for your organization.

<Callout kind="note" title="Prerequisite">
Every team you plan to manage with SCIM must have SSO enabled. Teams without it can't be selected when you create a mapping – they appear marked _"(enable SSO first)"_.
</Callout>

## How to enable provisioning in Eraser

An Eraser **Organization Admin** does this.

<Callout kind="note" title="Single-tenant customers">
If you are a single-tenant customer, replace **app.eraser.io** with **your-subdomain.eraser.io** throughout this guide.
</Callout>

1. Go to **[app.eraser.io/organization/dashboard](https://app.eraser.io/organization/dashboard)**.
2. In the left sidebar, select **Identity and settings**.
3. In the **Provisioning** section, click **Set up provisioning**.
4. Eraser reveals a bearer token once. Copy it – it's stored only as a hash and can't be retrieved later.
5. Copy the **SCIM base URL** from the field above it.


<Figure src="/assets/292333916f0662a09edb8212feb7183929af63a87a99e6e8d4f447736748fe3c-image.png" alt="" width="600px" border />


These are the two values Entra needs: the Tenant URL, `https://app.eraser.io/api/scim/v2`, and the secret token.

Leave the **Provisioning is active** toggle on. The badge beside it reads **Not connected yet** until Entra's first request arrives, then **Last sync**, followed by how long ago it ran.

## How to enable SCIM provisioning on MS Entra

An Entra admin does this and the Entra sections that follow.

1. In the Microsoft Entra admin center, open **Enterprise applications → Eraser**.

2. Select **Provisioning** in the left menu.

3. On the **Get started** tab, click **Connect your application**.

4. Under **Admin credentials**, set:

   - **Select authentication method:** `Bearer authentication`
   - **Tenant URL:** the SCIM base URL you copied from Eraser
   - **Secret token:** the bearer token you copied from Eraser

5. Click **Test connection**, confirm it succeeds, then click **Create**.


<Figure src="/assets/e8c50f41f635957822c12624bb7bfdf710a06bb9e3cca21829c0b15a98631487-image.png" alt="" width="600px" border />


The configuration's Overview will show _Current cycle status: Initial sync paused_ – expected, since provisioning isn't switched on yet.

## Checking attribute mappings

Eraser works with Entra's default attribute mappings, so there's nothing to change under **Manage → Attribute mapping**. Attributes Eraser doesn't store are ignored rather than rejected.

## How to add users and groups on Microsoft Entra

Entra only provisions what's assigned to the application.

1. In the Eraser application, go to **Users and groups**.
2. Click **Add user/group** and assign the groups that should have Eraser access.

**Assign groups rather than individual users** wherever you can – those group assignments are what you'll map to Eraser teams later. Entra provisions a group's members as users and the group itself, but it does **not** expand nested groups, so assign the groups you actually want to map. Someone assigned directly belongs to no group, so only a base team rule will place them in a team.

## How to turn on and start provisioning

1. Go to **Manage → Provisioning**.

2. At the bottom, set **Provisioning Status** to **On**.

3. Click **Save**. The toggle defaults to **Off** on a new configuration, and the change doesn't apply until it's saved.


<Figure src="/assets/551dd2de97b205774d86e05e9d7d4f4585fc134d3b33a37cb289725b068d73dd-image.png" alt="" width="600px" border />


4. Return to **Overview** and click **Start provisioning**.


<Figure src="/assets/6b57c5082833ef01b7715b00361ee6481310fcbca1df04fee9f6f6cd44c451ab-image.png" alt="" width="600px" border />


The initial cycle can take **up to 40 minutes**, and Entra runs incremental cycles roughly every 40 minutes after that. **Monitor → Provisioning logs** shows per-user results. If requests keep failing, Entra quarantines the job and slows cycles to as little as once a day; the Overview page shows when this happens.

Nothing is granted yet: until you map a group, provisioned users are stored inert, with no account created and no membership changes. Once Entra's first request lands, Eraser's **Provisioning** badge reads **Last sync**, followed by how long ago it ran.

## Provisioning on demand

To see users and groups arrive now rather than waiting out the cycle, use **Provision on demand** in the left menu – search for a user or group and click **Provision**.

It handles 5 group members at a time, and never provisions anyone the regular cycle wouldn't.


<Figure src="/assets/07a95aa559c0358efa466a919987c818d1db5e18600a1c95000e5b7d14d826b8-image.png" alt="" width="650px" border />


## How to map directory groups to Eraser teams

Back in Eraser, an Organization Admin decides what each directory group means. Go to **Organization dashboard → Identity and settings → Group mappings**, where synced groups are listed under **Unmapped groups**.


<Figure src="/assets/effaaf61ed540742e277e6a43ae9c873df1a68860e7f67642deebd6e8ce71655-image.png" alt="" width="650px" border />


1. Find the group and click **Map**.

2. Choose the target team. Teams without SSO are disabled, marked _"(enable SSO first)"_. To grant org admin instead, choose **Entire organization (Org Admin)** at the bottom of the list.

3. Choose the role it grants: **Member** or **Admin**.

4. Review the impact preview – _"Adds N, removes M"_, naming the people affected. Save stays disabled until it loads.

5. Click **Save mapping**. Membership syncs immediately.


<Figure src="/assets/8863bfa16bb61408e04f3eb6d46db1d0b0e7bfd140b0fb58e5115abc4d15ee72-image-1785647771780.png" alt="" width="450px" border />


Groups you don't want in Eraser can be dismissed with **Ignore**; they keep syncing, and mapping one later supersedes the ignore.

- A user's role in a team is the **highest** any matching rule grants.
- A team with a mapping is **managed**: its membership list goes read-only and the invite box disappears.
- Removing a mapping keeps current members, then re-syncs against any rules that remain.

### Organization admins

Map a group to **Entire organization (Org Admin)** to make its members **Organization Admins**, with admin access to every team. Once any such rule exists, your directory owns the admin set: on each sync, users not in a mapped org-admin group lose org admin (they keep their team memberships), deactivating a user revokes it too, and the promote and remove admin actions in the Users pane are disabled in favor of the directory. Only the protected identity is exempt.

### Base team

A base team is an optional rule that puts every provisioned user into one team, on top of any group rules – someone in a mapped group ends up in both. Add one from the **add a base team** link in the section description.

It also gives your whole assigned population accounts, so everyone assigned in Entra consumes a license. Without one, only members of mapped groups get an account; anyone else is blocked at sign-in with _"Your account is not assigned to a team yet."_

## How to verify provisioning is working

In the Eraser organization dashboard:

- **Identity and settings → Recent activity** lists what happened. **Source** reads **Directory** for anything the IdP drove, or an admin's name for changes made in Eraser.
- **Teams** and **Users** gain a **Provisioning** column showing **SCIM managed** or **App managed**. The base team carries a **Base team** badge.
- A managed team's **Members** tab shows the read-only banner and no invite box.


<Figure src="/assets/9db2a34d4b30b0e8ff5c4fbda6c93890d7bb26d0d2fd3a61c83f225aa9c9c4fe-image.png" alt="" width="600px" border />


## Getting help

If provisioning isn't behaving as expected – a sync that won't start, users who can't sign in, or team membership that doesn't match your directory – email us at **[hello@eraser.io](mailto:hello@eraser.io)** and we'll help you work through it.

============================================================
# PAGE: Security
SOURCE_URL: https://docs.eraser.io/security
ORIGINAL_FILE: security.md
============================================================

# Security

Eraser adheres to best-in-class security practices to keep your sensitive data secure. We are proudly trusted by some of the world's largest companies and their security teams.

### Documentation

Please visit our [Trust Portal](https://eraser.trustshare.com) if you'd like to receive a copy of our security documentation including our SOC 2 type 2 report and penetration test report.

### Self-hosted (BYOC) or single-tenancy

If you're an enterprise customer that would like self-hosting or single-tenancy options, please reach out to [hello@tryeraser.com](mailto:hello@tryeraser.com).

Please note that these options are only available on the Enterprise plan and not on the Business or Business Plus plan.

### AI practices

Neither Eraser nor our LLM providers (Anthropic and OpenAI) will train models with your data.

============================================================
# PAGE: Sharing a file
SOURCE_URL: https://docs.eraser.io/sharing-a-file
ORIGINAL_FILE: sharing-a-file.md
============================================================

# Sharing a file

## File type

There are two file types in Eraser:

* **Team File (default)**: Accessible by all team members.
* **Private File**: Accessible to file creator and invited collaborators.

Here's the full list of differences:

|                    | Team file                     | Private file                                       |
| :----------------- | :---------------------------- | :------------------------------------------------- |
| Description        | Default file type in Eraser   | Files that only select collaborators should access |
| Access             | All team members              | Only file creator + invited users                  |
| Plans              | All plans including Free plan | Paid plans                                         |
| Can be in folders? | Yes                           | No                                                 |
| Link access        | Can enable and configure      | Disabled                                           |

### Changing file type

The file type can be changed in the **Share File** menu by clicking on the Share button in the file header. Only the file creator can change the file type. 

<Figure src="/assets/6937cff-change-file-type.png" alt="Changing a file between document and canvas from the share menu." width="650px" border />

## Link access

There are four link access settings in Eraser. 

* **No link access**: Only team members or invited guests. Paid plans only.
* **Anyone with the link can edit (default)**: Anyone with the link can edit. Requires Eraser account.
* **Publicly viewable**: Anyone with the link can view. Does not require Eraser account.
* **Publicly editable**: Anyone with the link can edit. Does not require Eraser account. Paid plan only.

Settings apply at the file level. Teams on the Paid plans can change the default setting.

Link access settings options are available only for team files. Private files have no link access and can't be changed.

### Changing link access

Link access can be changed in the **Share File** menu by clicking on the Share button in the file header.

<Figure src="/assets/794f7d3-change-link-access.png" alt="Changing a file’s link access in the share menu." width="650px" border />

### Link access for new files

You can set the link access of all new team files in [Team Settings](https://app.eraser.io/dashboard/all?settings=team-settings), under **Link Access for New Files**. Private files aren't affected.

<Figure src="/assets/link-access-for-new-files.png" alt="The Link Access for New Files setting in Team Settings, with its four options." width="420px" border />

## Maps

[Maps](/maps) have the same settings, under **Share map**. People who can't edit a map open it in Present – see [Presenting and sharing maps](/presenting-maps).

============================================================
# PAGE: SAML SSO
SOURCE_URL: https://docs.eraser.io/sso
ORIGINAL_FILE: sso.md
============================================================

# SAML SSO

Note that SAML SSO is only available to customers on the Business Plus Plan and Enterprise Plan.

## Quick overview

1. Upgrade to Business Plus Plan or higher ([how-to](/plans))
2. Turn on SSO in Eraser ([how-to](#how-to-enable-sso-in-eraser))
3. Using MS Entra
   1. Install Eraser on your identity provider (e.g. Active Directory) ([how-to](#how-to-install-eraser-on-ms-entra-ad))
   2. Fill out SSO configuration fields in Eraser  (e.g. Active Directory) ([how-to](#how-to-fill-out-sso-configuration-fields-in-eraser))
   3. Add users to Eraser on your identity provider (e.g. Active Directory) ([how-to](#how-to-add-users-on-microsoft-entra))
4. Using Okta
   1. Install Eraser on your identity provider (e.g. Okta) ([how-to](#how-to-install-eraser-on-okta))
   2. Fill out SSO configuration fields in Eraser  (e.g. Okta) ([how-to](#how-to-enable-sso-in-eraser-for-okta))
   3. Add users to Eraser on your identity provider (e.g. Okta) ([how-to](#how-to-add-users-on-okta))
5. Send invites to users to join team in Eraser ([how-to](#how-to-send-a-team-invite-in-eraser))
6. Enable just-in-time (JIT) provisioning

## How to enable SSO in Eraser

Under Settings > [Team Settings](https://app.eraser.io/dashboard/all?settings=team-settings), find the SAML SSO toggle and turn it on. Note that this toggle will only be available if you're on a Business Plus Plan or Enterprise Plan.

Verified Domain and Entity ID should already be filled out.

<Figure src="/assets/d7aa6ac-image.png" alt="" />

## How to install Eraser on MS Entra (AD)

## Configuring Entra

<Callout kind="warning" title="Required role">
An **Entra admin** needs to perform the below
</Callout>

1. On your Entra dashboard, click on "Add > Enterprise application"

<Figure src="/assets/d4d9258-image.png" alt="" />

2. Click on "Create your own application"

<Figure src="/assets/d2785cd-image.png" alt="" />

3. Enter "Eraser" as name of app, select "Integrate any other application you don't find in the gallery (Non-gallery)", and select "Create".

<Figure src="/assets/8679980-image.png" alt="" width="450px" border />

4. In the "Eraser" application profile, select "Set up single sign on"

<Figure src="/assets/71afe66-image.png" alt="" />

5. Select "SAML" as single sign-on method

<Figure src="/assets/9e1907c-image.png" alt="" />

6. In the "Basic SAML Configuration" section, click on "Edit"

<Figure src="/assets/3af9170-image.png" alt="" width="550px" border />

7. Fill in "Identifier (Entity ID)" and "Reply URL (Assertion Consumer Service URL)" with the below information, then click "Save".

* **Identifier (Entity ID):[https://app.eraser.io](https://app.eraser.io)**
* **Reply URL (Assertion Consumer Service URL):[https://app.eraser.io/auth/callback/YOUR-DOMAIN.COM](https://app.eraser.io/auth/callback/YOUR-DOMAIN.COM)**
  * Replace YOUR-DOMAIN.COM with your actual domain. For example, if your domain is acme.com, it would be [https://app.eraser.io/auth/callback/acme.com](https://app.eraser.io/auth/callback/acme.com)
* If you are a single-tenant customer, replace _**app.eraser.io**_ with _**your-subdomain.eraser.io**_

<Figure src="/assets/81a4d75-image.png" alt="" width="550px" border />

8. Make sure SAML assertion encryption is not being applied.
   1. Open "Enterprise Applications > Eraser > Security > Token Encryption"
   2. If there are any active certificates, click on the three dots and click "Deactivate token encryption certificate"

## How to fill out SSO configuration fields in Eraser

<Callout kind="warning" title="Required role">
An **Eraser admin** needs to perform the below
</Callout>

_Note that the below steps are based on Microsoft Entra but any other identity provider (e.g. Okta) can be used as well._

1. Copy "**Login URL**" from the SSO setup page in Entra and paste it into the "**SAML Sign-In URL**" field in the Eraser [SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).

<Figure src="/assets/66b4ae8-image.png" alt="" width="600px" border />

<Figure src="/assets/73ab29c-image.png" alt="" />

2. Copy "**Microsoft Entra Identifier**" from the SSO setup page in Entra and paste it into the "**Identity Provider Issuer**" field in the [Eraser SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).
   1. Refer to screenshots in the previous step
3. Download "**Certificate (Base 64)**" from the SSO setup page in Entra. Open the downloaded `Eraser.cer` file in a text editor and copy the text content of the file.

<Figure src="/assets/400ed12-image.png" alt="" width="600px" border />

4. Paste the certificate content copied from the previous step into the "**Key x509 Certificate**" field in the [Eraser SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).

<Figure src="/assets/031f960-image.png" alt="" />

5. Press "Save".

## How to add users on Microsoft Entra

<Callout kind="warning" title="Required role">
An **Entra admin** needs to perform the below
</Callout>

_Note that in order to grant a user access to Eraser, the user must be BOTH granted access to Eraser on Microsoft Entra AND sent a team invite in Eraser._

1. Open the "Eraser" application profile in Microsoft Entra and click on "Assign users and groups"

<Figure src="/assets/4863036-image.png" alt="" />

2. Click on "Add user/group"

<Figure src="/assets/e24e5be-image.png" alt="" />

3. Add users as necessary. Once completed, the added users should show on the screen from the previous step.

## How to install Eraser on Okta

## Configuring Okta

<Callout kind="warning" title="Required role">
An **Okta admin** needs to perform the below
</Callout>

1. On your Okta dashboard, click on "Applications"
2. Click on "Create App Integration"

<Figure src="/assets/a87faff-JGhZlpBRBdOjQYKe2Oipn.png" alt="Screenshot 2024-08-09 at 11.17.31 AM.png" />

3. Select "SAML 2.0" and click "Next"

<Figure src="/assets/e49b8de-J2wtNtAkK_fKoiuUIsyi9.png" alt="Screenshot 2024-08-09 at 11.19.27 AM.png" />

4. Enter "Eraser" as the App Name
5. [Download this file](https://drive.google.com/file/d/1hTOMeSR8hxNdNsBisG3MLJjX5NGerGXJ/view?usp=sharing) to use as the logo. Upload the logo in Okta and click "Next"

<Figure src="/assets/08e9b4d-oOBcQK2N-BZT25E17qrte.png" alt="Screenshot 2024-08-09 at 11.20.56 AM.png" />

6. Fill in "Single sign-on URL" and "Audience URI (SP Entity ID)" with the below information
   1. **Single sign-on URL:**[﻿https://app.eraser.io/auth/callback/YOUR-DOMAIN.COM](https://app.eraser.io/auth/callback/YOUR-DOMAIN.COM)
      1. Replace YOUR-DOMAIN.COM with your actual domain. For example, if your domain is acme.com, it would be [﻿https://app.eraser.io/auth/callback/acme.com](https://app.eraser.io/auth/callback/acme.com)
   2. **Audience URI (SP Entity ID)**:[﻿https://app.eraser.io](https://app.eraser.io/)
7. Make sure the following fields are correct:
   1. "Name ID format" is set to "Unspecified"
   2. "Application username" is set to "Okta username"
   3. "Update application username on" is set to "Create and update"

<Figure src="/assets/1cf0ac4-KGHIjuCiGzWiBCiC_q_Ck.png" alt="Screenshot 2024-08-09 at 12.52.23 PM.png" />

8. Add the following **Attribute Statements**:

   1. `FirstName`: `user.firstName`
   2. `LastName`: `user.lastName`

<Figure src="/assets/41ae5f1f0268951f8d7d07065003b1781597e7cdce8a1431bbc109410fce133d-image.png" alt="" width="500px" />

<br />

9. Scroll down and click "Next". You'll see a questionnaire for Okta; answering it is optional. Click "Finish" for the next step

<Figure src="/assets/5322811-DA8fkP3BaU_cve7Q_hp9g.png" alt="Screenshot 2024-08-09 at 12.54.59 PM.png" />

10. Scroll down and click on "**More Details**"

<Figure src="/assets/d851e1f-p-dLPjw28RPyrM4GKTZ-Z.png" alt="Screenshot 2024-08-09 at 11.35.08 AM.png" />

<br />

## How to enable SSO in Eraser for Okta

<Callout kind="warning" title="Required role">
An Okta admin needs to perform the below
</Callout>

1. In Eraser under Settings > [﻿Team Settings](https://app.eraser.io/dashboard/all?settings=team-settings), find the SAML SSO toggle and turn it on. Note that this toggle will only be available if you're on a Business Plus Plan or Enterprise Plan. Verified Domain and Entity ID should already be filled out.

   <Figure src="/assets/15e4a44-Screenshot_2024-08-12_at_12.51.09_PM.png" alt="" />
2. Copy "**Sign on URL**" from the Sign on page in Okta and paste it into the "**SAML Sign-In URL**" field in the Eraser [﻿SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).
3. Copy "**Issuer**" from the Sign on page in Okta and paste it into the "**Identity Provider Issuer**" field in the [﻿Eraser SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).

<Figure src="/assets/e3826c8-Screenshot_2024-08-12_at_12.45.31_PM.png" alt="" width="450px" />

4. Download the Signing Certificate. Click the download button. Open the downloaded file in a text editor and copy the text content of the file.
5. Paste the certificate content copied from the previous step into the "**Key x509 Certificate**" field in the [﻿Eraser SAML SSO settings page](https://app.eraser.io/dashboard/all?settings=team-settings).

   <Figure src="/assets/9c4b9f7-Screenshot_2024-08-09_at_12.01.13_PM.png" alt="" />
6. Press "save"

## How to add users on Okta

<Callout kind="warning" title="Required role">
An **Okta admin** needs to perform the below
</Callout>

_Note that in order to grant a user access to Eraser, the user must be BOTH granted access to Eraser in Okta AND sent a team invite in Eraser._

1. In Okta click on the "Assignments" tab

   <Figure src="/assets/51b9c34-Screenshot_2024-08-09_at_12.02.33_PM.png" alt="" />
2. Click "Assign" and select "Assign to People"

   <Figure src="/assets/6474910-Screenshot_2024-08-09_at_12.03.51_PM.png" alt="" />
3. Find the individual you'd like to add and click "Assign"

   <Figure src="/assets/cfe8f3c-Screenshot_2024-08-09_at_12.04.02_PM.png" alt="" />
4. Confirm the new individual's username and click "Save and Go Back". You can select more individuals to add or if you are done you can click "Done"

## How to send a team invite in Eraser

<Callout kind="warning" title="Required role">
An **Eraser admin** needs to perform the below
</Callout>

_Note that in order to grant a user access to Eraser, the user must be BOTH granted access to Eraser on your IdP (i.e. Microsoft Entra or Okta) AND sent a team invite in Eraser, unless JIT provisioning is enabled._

1. Open Settings > [Team Members](https://app.eraser.io/dashboard/all?settings=members).

<Figure src="/assets/4c1f453c0dbff8f020ea0022af4ffbfe687780a84e791132d3c3385ca0b01e33-image.png" alt="" />

2. Invite users as necessary.
   1. An invite email will be sent to the user to join the team.
   2. Note that the team will be billed for each team member.

## Just-in-time (JIT) provisioning

<Callout kind="warning" title="Required role">
An **Eraser admin** needs to perform the below
</Callout>

_If just-in-time provisioning is enabled, the admin only needs to add the end user in the IdP without having to invite the user in Eraser as well. Once a user is added on the IdP by the admin, a user will be automatically added to the JIT-enabled team when signing up or signing in using SSO._

Here's how to enable just-in-time provisioning:

1. Open Settings > [Team Members](https://app.eraser.io/dashboard/all?settings=members).

<Figure src="/assets/6a4e4f302055c8c1d45659b41e6c2d4575dde11cbbc18c4f4c3a3bbd1251e3df-image.png" alt="" border />

2. Turn on the toggle "Enable just-in-time provisioning"

============================================================
# PAGE: Teams
SOURCE_URL: https://docs.eraser.io/teams
ORIGINAL_FILE: teams.md
============================================================

# Teams

A **team** is a group of **members** that regularly work together and share access to Eraser files. Teams are an important concept in Eraser because all users and files in Eraser belong to a team, even if it is a single-member team.

## Creating a team

A team is created during sign-up or on the first time the user navigates to the [dashboard](https://app.eraser.io/dashboard/all?ref=docs). During the team creation process you can configure:

* Team name
* Invited members
* Auto-join based on email domain

## Team settings

The [Team Settings page](https://app.eraser.io/dashboard/all?settings=team-settings) allows for configuring team settings.

<Figure src="/assets/team-settings.png" alt="The Team Settings page, with General, Sharing, and Authentication sections." />

### Team name

You can change your team's name.

### Diagram format

Team admins choose what AI creates when asked for an architecture diagram or a flowchart:

* **Freeform** (the default) – a [freeform diagram](/freeform-diagrams)
* **Code (DSL)** – [diagram as code](/diagram-as-code), with automatic layout

### Link access for new files

Who can open a new team file from its Eraser link. Private files aren't affected. It can be one of:

* No link access (Paid plan required)
* Anyone with the link can edit
* Publicly viewable
* Publicly editable (Paid plan required)

### Download links for exports

When an AI agent or script exports a diagram through the [MCP server](/mcp) or the API, Eraser can return the file itself or a download link to it. This setting controls which links are allowed.

* **Permanent or expiring links** (default): A download link works for whoever has it, forever or until it expires.
* **Expiring links only**: Download links expire after 1 hour by default, or later if a request asks.
* **No links**: No download links. Exports come back as the file itself.

### Delete team

You can delete the team and all the files that belong to the team. This option is visible to the team admin only if:

* There are no other members on your team AND
* Your team does not have an active paid subscription

## Multiple teams

A user can belong to multiple teams in Eraser. 

### Switching teams

You can switch between teams by using the team switcher dropdown on the dashboard.

<Figure src="/assets/200f7c8-Team_switcher.png" alt="The team switcher open, listing the teams the account belongs to." border />

### Join or create a new team

On the dashboard, click on the team switcher dropdown and select "Join or Create team"

* **Join team**: Join any teams you are eligible to auto-join based on your email domain.
* **Create team**: Create a new team

============================================================
# PAGE: Usage-based pricing
SOURCE_URL: https://docs.eraser.io/usage-based-pricing
ORIGINAL_FILE: usage-based-pricing.md
============================================================

# Usage-based pricing

## Overview

**Usage-based pricing** allows users to extend their usage of AI credits beyond plan limits. Usage-based pricing is only available on paid plans. API calls require usage-based pricing to be enabled. Users can set a monthly spending limit to control additional charges.

## Enabling usage-based pricing

1. Navigate to Settings > [Plans and Billing](https://app.eraser.io/dashboard/all?settings=plans)
2. Locate the Usage-Based Pricing section.
3. Toggle  on **Enable usage-based pricing**.

![](/assets/23681b071bfd8bbefc480511ae3343784372582faf6bc2f21bda17f0345a6335-image.png)

## Managing spend limits

Users can set and adjust their [monthly spending limits](https://app.eraser.io/dashboard/all?settings=plans) to ensure they do not exceed their intended budget.

* When 80% of the spend limit is reached, team admins will receive an alert notification email.
* When 100% of the spend limit is reached, team admins will receive another notification email and users on the team will not be able to use AI credits beyond plan limits or make API calls.

## Viewing current spend

The **[Usage page](https://app.eraser.io/dashboard/all?settings=usage)** provides a detailed view of usage-based charges, including the total amount spent and a breakdown of costs for the current month.

## Pricing breakdown

| Type                         | Rate                |
| :--------------------------- | :------------------ |
| AI credits                   | $60 per 100 credits |
| API calls (/render/prompt)   | $80 per 100 calls   |
| API calls (/render/elements) | $20 per 100 calls   |

Note: `/render/prompt` uses AI to generate a diagram from a prompt. `/render/elements` takes Eraser diagram code and returns a rendered diagram as an image.

## Example usage

A Business Plan user receives 100 AI credits per month. If they consume 115 AI credits and 5 `/render/prompt` API calls, their usage-based charges are calculated as follows:

* AI Credits: 15 extra credits billed at $60 per 100 credits → $9.00
* API Calls: 5 calls billed at $80 per 100 calls → $4.00
* **Total usage-based charges: $13.00**

## Billing information

Usage-based charges are billed on a **calendar-month basis**. At the end of each month, your usage from that month is added to your next invoice. For example, if your billing cycle starts on the 14th of each month, any usage from February 1 to February 28 will appear on your March 14 bill.

## FAQs

### What happens if I reach my spending limit?

Once the limit is reached, additional API calls and AI credit usage beyond the plan limits will be blocked until the next calendar month.

### Can I increase my limit mid-month?

Yes, users can adjust their monthly spend limit at any time to accommodate additional usage.

### Who can manage usage-based pricing and spend limits?

Team admins can toggle usage-based pricing on or off and adjust spend limits.

============================================================
# PAGE: Using the Confluence integration
SOURCE_URL: https://docs.eraser.io/using-the-confluence-integration
ORIGINAL_FILE: using-the-confluence-integration.md
============================================================

# Using the Confluence integration

## What does the Confluence integration do?

* It allows Eraser users to embed live updating Eraser figures and files into a Confluence page.
* Anyone with access to the Confluence page will be able to see the embedded Eraser figure or file.

## Installing the integration

1. In the [Atlassian Marketplace](https://marketplace.atlassian.com/), search for Eraser and select "[Eraser for Confluence](https://marketplace.atlassian.com/apps/1232673/eraser-for-confluence?hosting=cloud\&tab=overview)"
2. Click `Get it now`

<Figure src="/assets/video/de40187-install-confluence-app.mp4" alt="Installing the Eraser app from the Confluence marketplace." border video />

## Embedding Eraser previews

### Method A. Using the `/eraser` command

This method ensures that any viewer with access to the Confluence page can view the Eraser preview regardless of whether they have an Eraser account or have access to the file on Eraser.

#### Embedding a figure

1. In an Eraser file, select a figure (here's more on [figures](/figures))
2. Click on "Copy link" in the bottom formatting menu
3. In a Confluence page, type `/eraser` and select the "Eraser" option
4. If this is the first time, you'll be asked to sign into your Eraser account
5. Paste URL into the Eraser link field and click on "Embed preview"

<Figure src="/assets/video/b9c82cb-eraser-command-confluence.mp4" alt="Typing the Eraser command in Confluence to embed a figure." border video />

#### Embedding a file

1. In an Eraser file, click on the "Copy link" button on the top right
2. In a Confluence page, type `/eraser` and select the "Eraser" option
3. If this is the first time, you'll be asked to sign into your Eraser account
4. Paste URL into the Eraser link field and click on "Embed preview"

### Method B. Pasting link directly into Confluence page

Eraser previews created in this method will require viewers to first authenticate via Eraser in the case of private files and files with no link access.

1. In an Eraser file, copy a figure or file link
2. In a Confluence page, directly paste in the link

<Figure src="/assets/video/055732d-paste-link-to-confluence.mp4" alt="Pasting an Eraser figure link into Confluence, which expands into an embed." border video />

## Managing and removing the integration

You can manage and remove the integration in Confluence from "Settings" > "Atlassian Marketplace" > "Manage Apps".

<Figure src="/assets/617f1c5-removing-eraser-confluence-app.png" alt="Removing the Eraser app from a Confluence site." border />

## Access permissions

* The Confluence app is installed at the site-level. Any Confluence teammate that wants to newly embed Eraser figure or files will not need to install the app. They may be required to authenticate with Eraser depending on the embedding method.

### Previews created via [Method A](#method-a-using-the-eraser-command)

* Live previews can be created if the preview creator has access to the Eraser file, including:
  * Team files (regardless of link sharing settings)
  * Private files
* The preview will load for anyone who has access to the Confluence page

### Previews created via [Method B](#method-b-pasting-link-directly-into-confluence-page)

* The same applies, except viewers will need to authenticate via Eraser in the case of previews of private files and files with no link access.

============================================================
# PAGE: Using the Notion integration
SOURCE_URL: https://docs.eraser.io/using-the-notion-integration
ORIGINAL_FILE: using-the-notion-integration.md
============================================================

# Using the Notion integration

## What does the Notion integration do?

* It allows Eraser users to embed live updating Eraser figures and files into a Notion page.
* Anyone with access to the Notion page will be able to see the embedded Eraser figure or file.

## Installing the integration

### Option A. Installing from account settings

1. In Notion, open `Settings & members` > `My connections` (or click [this link](https://www.notion.so/?target=connected_apps))
2. Click on `See all` under `Discover new connections`
3. Search for Eraser and click "Connect"

<Figure src="/assets/video/bd4729f-Installing_from_settings.mp4" alt="Installing the Notion integration from Eraser account settings." border video />

### Option B. Installing by pasting in an Eraser link

1. Copy an Eraser file link
   1. It will look something like `app.eraser.io/workspace/file-id`
2. Paste link into any Notion page
3. Click on "Connect to Eraser to update"

<Figure src="/assets/video/c0cc52d-Installing_by_pasting_link.mp4" alt="Installing the Notion integration by pasting an Eraser link into Notion." border video />

## Embedding Eraser previews

### Embedding a figure

1. In an Eraser file, select a figure (here's more on [figures](/figures))
2. Click on "Copy link" in the bottom formatting menu
3. Paste link into a Notion page
4. Select "Paste as preview"

<Figure src="/assets/video/019128f-Embedding_a_figure_in_Notion.mp4" alt="Embedding an Eraser figure in a Notion page." border video />

### Embedding a file

1. In an Eraser file, click on the "Copy link" button on the top right
2. Paste link into a Notion page
3. Select "Paste as preview"

## Managing and removing the integration

You can manage and remove the integration in Notion from "Settings & members" > "My connections".

<Figure src="/assets/08026a9-image.png" alt="" border />

## Access permissions

* The Notion integration can create live previews of Eraser files that the preview creator has access to, including:
  * Team files (regardless of link sharing settings)
  * Private files
* The embed preview will load for anyone who has access to the Notion page
* The integration is installed on a per user basis. Any Notion teammate that wants to newly embed Eraser figure or files will also need to install the Eraser integration in Notion.