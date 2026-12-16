============================================================
# PAGE: AI diagrams
SOURCE_URL: https://docs.eraser.io/ai-diagrams
ORIGINAL_FILE: ai-diagrams.md
============================================================

# AI diagrams

## What are AI diagrams?

Eraser can generate stunning diagrams in seconds using AI.

* The **user input** can be **any text that represents a diagram** – usually natural language or a code snippet.
* The **output** is a diagram you can edit by hand or with further AI prompts. Architecture diagrams and flowcharts are [freeform diagrams](/freeform-diagrams) unless your team's [diagram format](/freeform-diagrams#diagram-format) is Code (DSL); the other types are [diagram-as-code](/diagram-as-code).

<Figure src="/assets/9b0dd83-image.png" alt="" border />

## How to create an AI diagram

1. In the canvas, open the insert menu (or press `/`).
2. Select **Diagram as Code** then **AI Diagram** (or press `⌘/Ctrl+J`).
3. Enter prompt using natural language or code snippet.
4. (Optional) Select diagram type.
5. Click "Generate".

<Figure src="/assets/9d35bd1-image.png" alt="" border />

## Selecting a diagram type

Users can optionally select a diagram type manually. If not selected, Eraser AI will automatically choose the most suitable diagram type for the provided input.

<Figure src="/assets/a37098d-image.png" alt="" width="700px" border />

The possible diagram types are the same as what is available in diagram-as-code:

* Sequence Diagrams
* Entity Relationship Diagrams
* Cloud Architecture Diagrams
* Flow Charts

## Generating a diagram from a file

To attach a file, press `/` in an empty prompt and choose **Image** or **File**, or drag it in. See [File-to-diagram](/file-to-diagram) for supported types.

<Figure src="/assets/f5bd3b6437e086c3d927f2a55ba2f5855b7009151017d1cf8d911035e281d5d0-image.png" alt="The AI chat reference menu, with Image and File under Upload File" width="550px" border />

## Examples

Here are some examples of diagrams you can create using AI diagrams.

### Stripe payment flow

```eraser
// Source: https://stripe.com/docs/payments/quickstart

// server.rb

require 'sinatra'
require 'stripe'
# This is a public sample test API key.
# Don’t submit any personally identifiable information in requests made with this key.
# Sign in to see your own test API key embedded in code samples.
Stripe.api_key = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'

set :static, true
set :port, 4242

# Securely calculate the order amount
def calculate_order_amount(_items)
  # Replace this constant with a calculation of the order's amount
  # Calculate the order total on the server to prevent
  # people from directly manipulating the amount on the client
  1400
end

# An endpoint to start the payment process
post '/create-payment-intent' do
  content_type 'application/json'
  data = JSON.parse(request.body.read)

  # Create a PaymentIntent with amount and currency
  payment_intent = Stripe::PaymentIntent.create(
    amount: calculate_order_amount(data['items']),
    currency: 'usd',
    automatic_payment_methods: {
      enabled: true,
    },
  )

  {
    clientSecret: payment_intent['client_secret']
  }.to_json
end

// checkout.html

<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Accept a payment</title>
    <meta name="description" content="A demo of a payment on Stripe" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="checkout.css" />
    <script src="https://js.stripe.com/v3/"></script>
    <script src="checkout.js" defer></script>
  </head>
  <body>
    <!-- Display a payment form -->
    <form id="payment-form">
      <div id="link-authentication-element">
        <!--Stripe.js injects the Link Authentication Element-->
      </div>
      <div id="payment-element">
        <!--Stripe.js injects the Payment Element-->
      </div>
      <button id="submit">
        <div class="spinner hidden" id="spinner"></div>
        <span id="button-text">Pay now</span>
      </button>
      <div id="payment-message" class="hidden"></div>
    </form>
  </body>
</html>

// checkout.js

// This is a public sample test API key.
// Don’t submit any personally identifiable information in requests made with this key.
// Sign in to see your own test API key embedded in code samples.
const stripe = Stripe("pk_test_TYooMQauvdEDq54NiTphI7jx");

// The items the customer wants to buy
const items = [{ id: "xl-tshirt" }];

let elements;

initialize();
checkStatus();

document
  .querySelector("#payment-form")
  .addEventListener("submit", handleSubmit);

let emailAddress = '';
// Fetches a payment intent and captures the client secret
async function initialize() {
  const response = await fetch("/create-payment-intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  const { clientSecret } = await response.json();

  const appearance = {
    theme: 'stripe',
  };
  elements = stripe.elements({ appearance, clientSecret });

  const linkAuthenticationElement = elements.create("linkAuthentication");
  linkAuthenticationElement.mount("#link-authentication-element");

  linkAuthenticationElement.on('change', (event) => {
    emailAddress = event.value.email;
  });

  const paymentElementOptions = {
    layout: "tabs",
  };

  const paymentElement = elements.create("payment", paymentElementOptions);
  paymentElement.mount("#payment-element");
}

async function handleSubmit(e) {
  e.preventDefault();
  setLoading(true);

  const { error } = await stripe.confirmPayment({
    elements,
    confirmParams: {
      // Make sure to change this to your payment completion page
      return_url: "http://localhost:4242/checkout.html",
      receipt_email: emailAddress,
    },
  });

  // This point will only be reached if there is an immediate error when
  // confirming the payment. Otherwise, your customer will be redirected to
  // your `return_url`. For some payment methods like iDEAL, your customer will
  // be redirected to an intermediate site first to authorize the payment, then
  // redirected to the `return_url`.
  if (error.type === "card_error" || error.type === "validation_error") {
    showMessage(error.message);
  } else {
    showMessage("An unexpected error occurred.");
  }

  setLoading(false);
}

// Fetches the payment intent status after payment submission
async function checkStatus() {
  const clientSecret = new URLSearchParams(window.location.search).get(
    "payment_intent_client_secret"
  );

  if (!clientSecret) {
    return;
  }

  const { paymentIntent } = await stripe.retrievePaymentIntent(clientSecret);

  switch (paymentIntent.status) {
    case "succeeded":
      showMessage("Payment succeeded!");
      break;
    case "processing":
      showMessage("Your payment is processing.");
      break;
    case "requires_payment_method":
      showMessage("Your payment was not successful, please try again.");
      break;
    default:
      showMessage("Something went wrong.");
      break;
  }
}

// ------- UI helpers -------

function showMessage(messageText) {
  const messageContainer = document.querySelector("#payment-message");

  messageContainer.classList.remove("hidden");
  messageContainer.textContent = messageText;

  setTimeout(function () {
    messageContainer.classList.add("hidden");
    messageText.textContent = "";
  }, 4000);
}

// Show a spinner on payment submission
function setLoading(isLoading) {
  if (isLoading) {
    // Disable the button and show a spinner
    document.querySelector("#submit").disabled = true;
    document.querySelector("#spinner").classList.remove("hidden");
    document.querySelector("#button-text").classList.add("hidden");
  } else {
    document.querySelector("#submit").disabled = false;
    document.querySelector("#spinner").classList.add("hidden");
    document.querySelector("#button-text").classList.remove("hidden");
  }
}

// checkout.css

/* Variables */
* {
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  display: flex;
  justify-content: center;
  align-content: center;
  height: 100vh;
  width: 100vw;
}

form {
  width: 30vw;
  min-width: 500px;
  align-self: center;
  box-shadow: 0px 0px 0px 0.5px rgba(50, 50, 93, 0.1),
    0px 2px 5px 0px rgba(50, 50, 93, 0.1), 0px 1px 1.5px 0px rgba(0, 0, 0, 0.07);
  border-radius: 7px;
  padding: 40px;
}

.hidden {
  display: none;
}

#payment-message {
  color: rgb(105, 115, 134);
  font-size: 16px;
  line-height: 20px;
  padding-top: 12px;
  text-align: center;
}

#payment-element {
  margin-bottom: 24px;
}

/* Buttons and links */
button {
  background: #5469d4;
  font-family: Arial, sans-serif;
  color: #ffffff;
  border-radius: 4px;
  border: 0;
  padding: 12px 16px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  display: block;
  transition: all 0.2s ease;
  box-shadow: 0px 4px 5.5px 0px rgba(0, 0, 0, 0.07);
  width: 100%;
}
button:hover {
  filter: contrast(115%);
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}

/* spinner/processing state, errors */
.spinner,
.spinner:before,
.spinner:after {
  border-radius: 50%;
}
.spinner {
  color: #ffffff;
  font-size: 22px;
  text-indent: -99999px;
  margin: 0px auto;
  position: relative;
  width: 20px;
  height: 20px;
  box-shadow: inset 0 0 0 2px;
  -webkit-transform: translateZ(0);
  -ms-transform: translateZ(0);
  transform: translateZ(0);
}
.spinner:before,
.spinner:after {
  position: absolute;
  content: "";
}
.spinner:before {
  width: 10.4px;
  height: 20.4px;
  background: #5469d4;
  border-radius: 20.4px 0 0 20.4px;
  top: -0.2px;
  left: -0.2px;
  -webkit-transform-origin: 10.4px 10.2px;
  transform-origin: 10.4px 10.2px;
  -webkit-animation: loading 2s infinite ease 1.5s;
  animation: loading 2s infinite ease 1.5s;
}
.spinner:after {
  width: 10.4px;
  height: 10.2px;
  background: #5469d4;
  border-radius: 0 10.2px 10.2px 0;
  top: -0.1px;
  left: 10.2px;
  -webkit-transform-origin: 0px 10.2px;
  transform-origin: 0px 10.2px;
  -webkit-animation: loading 2s infinite ease;
  animation: loading 2s infinite ease;
}

@-webkit-keyframes loading {
  0% {
    -webkit-transform: rotate(0deg);
    transform: rotate(0deg);
  }
  100% {
    -webkit-transform: rotate(360deg);
    transform: rotate(360deg);
  }
}
@keyframes loading {
  0% {
    -webkit-transform: rotate(0deg);
    transform: rotate(0deg);
  }
  100% {
    -webkit-transform: rotate(360deg);
    transform: rotate(360deg);
  }
}

@media only screen and (max-width: 600px) {
  form {
    width: 80vw;
    min-width: initial;
  }
}
```

<Figure src="/assets/92a9c2e-image.png" alt="" width="550px" />

### Chatbot architecture

<Callout kind="note" title="Prompt">
Cloud architecture for a service that can take PDF files and allow users to have AI chat sessions regarding the content of the PDF files. Vectorize the PDF files using OpenAI's Embedding API and store them on a cloud vector database and store the text chunks in a separate storage. During a chat session, when a user asks a question, turn the question in to a vector using OpenAI's embedding API, then query the vector database. Use query result vectors to retrieve the associated text chunks. Query OpenAI's chat API with the retrieved text chunks and the original user question. Return results from OpenAI's chat API to the user. Use AWS and OpenAI infrastructure where applicable.
</Callout>

<Figure src="/assets/e20fdef-image.png" alt="" width="550px" />

### Auth0 auth flow

<Callout kind="note" title="Prompt">
// Source: [https://auth0.com/docs/get-started/authentication-and-authorization-flow/authorization-code-flow](https://auth0.com/docs/get-started/authentication-and-authorization-flow/authorization-code-flow)

User selects Login within application.  
Auth0's SDK redirects user to Auth0 Authorization Server (/authorize endpoint).  
Auth0 Authorization Server redirects user to login and authorization prompt.  
User authenticates using one of the configured login options, and may see a consent prompt listing the permissions Auth0 will give to the application.  
Auth0 Authorization Server redirects user back to application with single-use authorization code.  
Auth0's SDK sends authorization code, application's client ID, and application's credentials, such as client secret or Private Key JWT, to Auth0 Authorization Server (/oauth/token endpoint).  
Auth0 Authorization Server verifies authorization code, application's client ID, and application's credentials.  
Auth0 Authorization Server responds with an ID token and access token (and optionally, a refresh token).  
Application can use the access token to call an API to access information about the user.  
API responds with requested data.
</Callout>

<Figure src="/assets/19cf392-image.png" alt="" width="550px" />

### Gig marketplace architecture

<Callout kind="note" title="Prompt">
Cloud architecture for a marketplace for freelance developers to find work. Allow authentication via GitHub and LinkedIn. Use machine learning to recommend listings. Use React for the frontend, Vercel for deployment. Use a graph database to store user activities, use a SQL database for job listings. Allow payments to be directly made on the platform via Stripe. Use AWS infrastructure where applicable.
</Callout>

<Figure src="/assets/8efbfeb-image.png" alt="" width="550px" />

### Music site Prisma schema

```eraser
// Prisma schema

model albums {
  AlbumId  Int      @id
  ArtistId artists  @relation("albums_ArtistId_artists")
  Title    String
  trackses tracks[] @relation("albums_tracks_AlbumId", references: [AlbumId])
}

model genres {
  GenreId  Int      @id
  Name     String?
  trackses tracks[] @relation("genres_tracks_GenreId", references: [GenreId])
}

model artists {
  ArtistId Int      @id
  Name     String?
  albumses albums[] @relation("albums_ArtistId_artists")
}

model playlists {
  Name            String?
  PlaylistId      Int              @id
  playlist_tracks playlist_track[] @relation("playlist_track_PlaylistId_playlists")
}

model playlist_track {
  PlaylistId playlists @id(strategy: NONE) @relation("playlist_track_PlaylistId_playlists")
  TrackId    tracks    @id(strategy: NONE) @relation("playlist_track_TrackId_tracks")

  @@unique([PlaylistId, TrackId], name: "sqlite_autoindex_playlist_track_1")
}

model tracks {
  AlbumId         albums?          @relation("albums_tracks_AlbumId")
  Bytes           Int?
  Composer        String?
  GenreId         genres?          @relation("genres_tracks_GenreId")
  MediaTypeId     media_types      @relation("media_types_tracks_MediaTypeId")
  Milliseconds    Int
  Name            String
  TrackId         Int              @id
  UnitPrice       Float
  invoice_itemses invoice_items[]  @relation("invoice_items_TrackId_tracks")
  playlist_tracks playlist_track[] @relation("playlist_track_TrackId_tracks")
}

model invoices {
  BillingAddress    String?
  BillingCity       String?
  BillingCountry    String?
  BillingPostalCode String?
  BillingState      String?
  CustomerId        customers
  InvoiceDate       DateTime
  InvoiceId         Int             @id
  Total             Float
  invoice_itemses   invoice_items[] @relation("invoice_items_InvoiceId_invoices")
}

model invoice_items {
  InvoiceId     invoices @relation("invoice_items_InvoiceId_invoices")
  InvoiceLineId Int      @id
  Quantity      Int
  TrackId       tracks   @relation("invoice_items_TrackId_tracks")
  UnitPrice     Float
}

model media_types {
  MediaTypeId Int      @id
  Name        String?
  trackses    tracks[] @relation("media_types_tracks_MediaTypeId", references: [MediaTypeId])
}
```

![](/assets/4baf5f5-image.png)

### eCommerce SQL schema

```eraser
// SQL schema creation script

CREATE TABLE CART
(
  ID INTEGER PRIMARY KEY NOT NULL,
  CUSTOMER_ID INTEGER NOT NULL,
  NAME VARCHAR(50) NOT NULL
);
CREATE TABLE CART_ITEM
(
  CART_ID INTEGER NOT NULL,
  PRODUCT_ID INTEGER NOT NULL,
  ITEM_QTY INTEGER NOT NULL,
  LAST_UPDATED TIMESTAMP DEFAULT CURRENT_TIMESTAMP() NOT NULL,
  PRIMARY KEY ( CART_ID, PRODUCT_ID )
);
CREATE TABLE CATEGORY
(
  ID INTEGER PRIMARY KEY NOT NULL,
  NAME VARCHAR(50) NOT NULL,
  DESCRIPTION CLOB
);
CREATE TABLE CUSTOMER
(
  ID INTEGER PRIMARY KEY NOT NULL,
  NAME VARCHAR(100) NOT NULL,
  PASSWORD VARCHAR(20) NOT NULL,
  LAST_UPDATED TIMESTAMP DEFAULT CURRENT_TIMESTAMP() NOT NULL,
  REGISTRATION_DATE DATE DEFAULT CURRENT_DATE() NOT NULL
);
CREATE TABLE PRODUCT
(
  ID INTEGER PRIMARY KEY NOT NULL,
  NAME VARCHAR(50) NOT NULL,
  DESCRIPTION CLOB NOT NULL,
  PRICE DECIMAL(5,2) NOT NULL,
  STOCK_QTY INTEGER NOT NULL,
  LAST_UPDATED TIMESTAMP DEFAULT CURRENT_TIMESTAMP() NOT NULL,
  CATEGORY_ID INTEGER NOT NULL
);
ALTER TABLE CART ADD FOREIGN KEY ( CUSTOMER_ID ) REFERENCES CUSTOMER ( ID );
CREATE INDEX FK_CUSTOMERCART_INDEX_1 ON CART ( CUSTOMER_ID );
ALTER TABLE CART_ITEM ADD FOREIGN KEY ( CART_ID ) REFERENCES CART ( ID );
ALTER TABLE CART_ITEM ADD FOREIGN KEY ( PRODUCT_ID ) REFERENCES PRODUCT ( ID );
CREATE INDEX FK_CARTITEMPRODUCT_INDEX_B ON CART_ITEM ( PRODUCT_ID );
CREATE UNIQUE INDEX UNIQUE_NAME_INDEX_F ON CATEGORY ( NAME );
ALTER TABLE PRODUCT ADD FOREIGN KEY ( CATEGORY_ID ) REFERENCES CATEGORY ( ID );
CREATE INDEX FK_PRODUCTCATEGORY_INDEX_1 ON PRODUCT ( CATEGORY_ID );
```

<Figure src="/assets/6885754-image.png" alt="" width="650px" />

### Twitter data model

<Callout kind="note" title="Prompt">
Data model for Twitter that includes users, followers, DMs, likes, bookmarks, retweets, tweets, lists
</Callout>

<Figure src="/assets/9025b32-image.png" alt="" width="550px" />

### GitHub Action

```eraser
// source: https://github.com/google-github-actions/example-workflows/blob/main/workflows/deploy-cloudrun/cloudrun-docker.yml

    name: Build and Deploy to Cloud Run

    on:
      push:
        branches:
          - $default-branch

    env:
      PROJECT_ID: YOUR_PROJECT_ID
      GAR_LOCATION: YOUR_GAR_LOCATION
      REPOSITORY: YOUR_REPOSITORY_NAME
      SERVICE: YOUR_SERVICE_NAME
      REGION: YOUR_SERVICE_REGION

    jobs:
      deploy:
        permissions:
          contents: 'read'
          id-token: 'write'

        runs-on: ubuntu-latest
        steps:
          - name: Checkout
            uses: actions/checkout@v2

          - name: Google Auth
            id: auth
            uses: 'google-github-actions/auth@v0'
            with:
              token_format: 'access_token'
              workload_identity_provider: '${{ secrets.WIF_PROVIDER }}'
              service_account: '${{ secrets.WIF_SERVICE_ACCOUNT }}'
          - name: Docker Auth
            id: docker-auth
            uses: 'docker/login-action@v1'
            with:
              username: 'oauth2accesstoken'
              password: '${{ steps.auth.outputs.access_token }}'
              registry: '${{ env.GAR_LOCATION }}-docker.pkg.dev'
          - name: Build and Push Container
            run: |-
              docker build -t "${{ env.GAR_LOCATION }}-docker.pkg.dev/${{ env.PROJECT_ID }}/${{ env.REPOSITORY }}/${{ env.SERVICE }}:${{ github.sha }}" ./
              docker push "${{ env.GAR_LOCATION }}-docker.pkg.dev/${{ env.PROJECT_ID }}/${{ env.REPOSITORY }}/${{ env.SERVICE }}:${{ github.sha }}"
          - name: Deploy to Cloud Run
            id: deploy
            uses: google-github-actions/deploy-cloudrun@v0
            with:
              service: ${{ env.SERVICE }}
              region: ${{ env.REGION }}
              image: ${{ env.GAR_LOCATION }}-docker.pkg.dev/${{ env.PROJECT_ID }}/${{ env.REPOSITORY }}/${{ env.SERVICE }}:${{ github.sha }}
          - name: Show Output
            run: echo ${{ steps.deploy.outputs.url }}
```

<Figure src="/assets/51212ed-image.png" alt="" width="100px" />

### Doctor onboarding flow

<Callout kind="note" title="Prompt">
A flow to onboard doctors to an appointment scheduling app:

* Get practice locations. If more than 4 locations, add to Salesforce and continue. If more than 6 doctors, add to Salesforce, and continue.
  * If taking video calls, ask if authorized in Wyoming. If so, show WY Special Questionnaire. If not, finish onboarding
</Callout>

<Figure src="/assets/39f335a-image.png" alt="" width="250px" />

============================================================
# PAGE: Eraser AI FAQ
SOURCE_URL: https://docs.eraser.io/ai-faq
ORIGINAL_FILE: ai-faq.md
============================================================

# Eraser AI FAQ

### What AI model does Eraser AI use?

Eraser AI picks a model per task, such as Anthropic's Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5, and OpenAI's GPT-6.1 Sol and GPT-6 Luna.

### Will my data be used to train AI models?

No. Neither Anthropic, OpenAI nor Eraser will use your data to train AI models.

Eraser may analyze your usage to improve and enhance our AI feature.

### Will OpenAI store my data?

The API request to and response from OpenAI will be retained by OpenAI up to 30 days per their [Usage Policy](https://openai.com/policies/usage-policies).

On Eraser, your data will be safely stored per our [T&C](http://eraser.io/terms) and [Privacy Policy](https://www.eraser.io/privacy).

### What kind of security measures are in place?

Eraser takes security very seriously and adheres to best practices to keep your data secure. To learn more, request a copy of our SOC II type 2 audit report and / or our annual penetration test report.

### What is Eraser's approach to building Eraser AI?

This is our product philosophy behind Eraser AI, an AI copilot for technical design:

AI is a huge productivity boon that will drive dramatic automation for individuals and teams. At the same time, an "AI employee" cannot replace the human. Rather, we believe in AI-assisted workflows where users are able to make more informed decisions and save time and attention for higher value tasks thanks to Eraser AI.

============================================================
# PAGE: AI presets
SOURCE_URL: https://docs.eraser.io/ai-presets
ORIGINAL_FILE: ai-presets.md
============================================================

# AI presets

[AI presets](https://app.eraser.io/dashboard/ai-preset) let your team shape how Eraser's AI generates diagrams and documents. A preset is a reusable bundle of **rules**, **templates**, and **references** that you attach to a generation request. Instead of re-explaining your conventions every time, you capture them once in a preset and the AI applies them automatically.

A preset answers three questions for the AI:

* **Rules** – what must always be true? (styling, layout, branding, policies)
* **Templates** – what should the output be filled into? (a starting structure to complete)
* **References** – what should the AI read for context? (existing patterns, tech stack, guidelines)

Presets are scoped to a team, so everyone on the team generates output that looks and reads consistently.

## Who can manage presets

| Action                                     | Required role   |
| ------------------------------------------ | --------------- |
| View and use presets                       | Any team member |
| Create, edit, rename, delete a preset      | Team admin      |
| Add or remove rules, templates, references | Team admin      |
| Set or unset the default preset            | Team admin      |

## Managing presets

You manage presets from your team's AI settings. Each preset has three tabs – **Rules**, **Templates**, and **References** – for managing the items inside it.

### Create a preset

<Figure src="/assets/fbabdf5e4274355cf44f06b33664146d4289a4d218a654308f2445f56456de43-image.png" alt="" border />

1. Open your team's [AI presets](https://app.eraser.io/dashboard/ai-preset).
2. Create a new preset and give it a **name** and an optional **description**. The description helps teammates understand when to use it.
3. Add rules, templates, and references using the tabs (see the dedicated pages for each).

### Delete a preset

Deleting a preset removes it for the whole team. Templates and references are backed by regular Eraser files, so deleting the preset does **not** delete those files – it only unlinks them from the preset.

## Setting a default preset

A team can mark **one** preset as the default. When it is set,  that preset is automatically applied to any new AI chat session. Users can still unapply the preset from a chat session. Setting a new default automatically unsets the previous one.

## Using a preset in generation

<Figure src="/assets/ebc11ee7ebb1bed3b466a81fd63c57f201bd44057641085d4a7fa3f342c9db55-image.png" alt="" border />

When you generate a diagram or document with AI, you choose which preset applies:

1. In the AI sidebar, click on the + button
2. Select AI presets
3. Select the preset that you'd like to apply

When a preset is applied, Eraser intelligently selects the most relevant references and template for your specific request, then applies all of the preset's rules as generation guidelines. See the individual pages for details:

## Using a preset in the API and MCP

Pass the preset's ID as `presetId` to the [MCP](/mcp) AI tools (`create_diagram`, `update_diagram`, `create_document`, `update_document`) or the [`/api/render/prompt`](https://docs.eraser.io/reference/generate-diagram-from-prompt) endpoint. Omit it to use the team's default preset, or pass `null` for none. To use a template, name it in your prompt – see [Templates](/templates#in-the-api-and-mcp).

To find the ID, use the `list_presets` MCP tool, or select the preset on the [AI presets page](https://app.eraser.io/dashboard/ai-preset) and copy the `presetId` from the URL.

============================================================
# PAGE: Connecting Git repositories
SOURCE_URL: https://docs.eraser.io/connecting-git-repositories
ORIGINAL_FILE: connecting-git-repositories.md
============================================================

# Connecting Git repositories

Eraser supports connecting repositories from **GitHub**, **GitLab**, and **Azure DevOps** (**Bitbucket** coming soon). By connecting your Git repositories, you can:

* Use your codebase as context to automatically generate AI diagrams (e.g. "draw an architecture diagram of our `aws/staging/` environment")
* Set up Eraserbot to monitor and keep important diagrams synced with your code
* Commit `.md` and `.eraserdiagram` files directly to your repository from Eraser

Codebase diagrams work with every supported platform. Eraserbot monitors are available for GitHub and GitLab, and committing files back to your repository ([Git sync](/git-sync)) is available for GitHub.

To get started, connect your organization from your preferred Git platform.

## Connecting GitHub repositories

1. Go to **Settings** > [**Git Connect**](https://app.eraser.io/dashboard/all?settings=gitConnect)

<Figure src="/assets/7f79ce4aa95074ace82e75ababc94231102e3fc1612f89a111ca943138610eee-image.png" alt="" border />

2. Click **Connect new git org** > **GitHub**
3. Log in to your GitHub account, select the organization you'd like to connect, and install the Eraser GitHub App. Choose which repositories to authorize and click **Install & Authorize**.

<Figure src="/assets/0983b67-image.png" alt="" width="500px" border />

4. Your authorized repositories will appear on the [Git Connect](https://app.eraser.io/dashboard/all?settings=gitConnect) page in Eraser.

<Figure src="/assets/835f7e609ccf0d9cfb58ea30c6af4f4743aae23cdde5de481f3cc81f81b3b366-image.png" alt="" border />

## Connecting GitLab repositories

1. Go to **Settings** > [**Git Connect**](https://app.eraser.io/dashboard/all?settings=gitConnect)

<Figure src="/assets/7f79ce4aa95074ace82e75ababc94231102e3fc1612f89a111ca943138610eee-image.png" alt="" border />

2. Click **Connect new git org** > **GitLab**
3. Create a GitLab access token with `api` scope and paste it on this page. You can use a [personal](https://gitlab.com/-/user_settings/personal_access_tokens), [group](https://docs.gitlab.com/user/group/settings/group_access_tokens/), or [project](https://docs.gitlab.com/user/project/settings/project_access_tokens/) access token. 

<Figure src="/assets/7e033c93e8caf3fc1e712832d7743c51d5ec7aa526d0242ab739559e4fd7cc0f-image.png" alt="" border />

4. Select the GitLab projects you'd like to connect to Eraser.

<Figure src="/assets/560742619f9ef634b8849a2876d1645ec9bd6141c6495e89245363db0c0b6234-image.png" alt="" border />

5. Your connected projects will appear in the [Git Connect](https://app.eraser.io/dashboard/all?settings=gitConnect) page in Eraser.

<Figure src="/assets/ee5861240e171f35c77f3b94a410d3a5a569436389b14fa41aabb149fd0df12a-image.png" alt="" border />

## Connecting Azure DevOps repositories

1. Go to **Settings** > [**Git Connect**](https://app.eraser.io/dashboard/all?settings=gitConnect)
2. Click **Connect new git org** > **Azure DevOps**
3. Enter your Azure DevOps organization name — the part after `dev.azure.com/` in your repository URLs.
4. Create an Azure DevOps [personal access token](https://learn.microsoft.com/en-us/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate) with **Code (Read)** and **Project and Team (Read)** scopes, and paste it on this page. Scope the token to your organization rather than *All accessible organizations* — Microsoft is retiring multi-organization tokens on December 1, 2026.
5. Select the repositories you'd like to connect to Eraser. Repositories are listed as `project/repository`, because Azure DevOps repository names are only unique within a project.
6. Your connected repositories will appear on the [Git Connect](https://app.eraser.io/dashboard/all?settings=gitConnect) page in Eraser.

Because the token belongs to the user who created it, we recommend creating it under a service account so access doesn't break when someone leaves the team. Note that Azure DevOps deactivates a token if its owner doesn't sign in periodically, so the service account needs an occasional interactive sign-in.

### Azure DevOps Server (on-premises)

To connect a self-hosted Azure DevOps Server instance, check **Use an on-prem Azure DevOps Server** and enter your server URL — including any path prefix, for example `https://azuredevops.example.com/tfs` — along with your project collection name, usually `DefaultCollection`. Your server must be reachable from Eraser.

### What's supported

Azure DevOps repositories can be used as context for [codebase diagrams](/codebase-diagrams) and AI chat. [Git sync](/git-sync) and [Eraserbot monitors](/eraserbot) are not currently available for Azure DevOps.

## Managing Git repositories

For each connected repository, you can configure one of the following access levels:

* **Active**: Eraser can access this repository to generate [codebase diagrams](/codebase-diagrams) and enable [Eraserbot monitors](/eraserbot).
* **Active and synced** (GitHub only): In addition to all the Active capabilities, Eraser can also commit `.md` files and `.eraserdiagram` files to the repository and pull them back in.
* **Inactive**: Eraser has no access to this repository.

<Figure src="/assets/e72679f4cd93b3cb6bc56710ee4c52ab0ba631903459f441f9f08ad3db96f709-image.png" alt="" border />

## Organization-wide connections

Organization admins can connect a Git platform once for every team: in the [Organization Dashboard](/organizations), open **Git Connect** and click **Connect new git org**. Teams see the connection read-only, marked **ORG**.

To share a team's existing connection, an organization admin opens **Manage** on it in that team's **Git Connect** settings and chooses **Move to organization**. A synced organization repository has a home team, which receives its synced files.

============================================================
# PAGE: AI documents
SOURCE_URL: https://docs.eraser.io/description-generation
ORIGINAL_FILE: description-generation.md
============================================================

# AI documents

You can automatically generate descriptive text from your diagram. This is useful when you want a text snippet to include alongside the diagram in a document (e.g., design doc, SOP) or presentation.

## How to generate description from a diagram

1. Create a [new AI diagram](/ai-diagrams), or a [new diagram-as-code](/diagram-as-code).
2. Select the diagram, then on top of the sidebar, select "**AI**".

<Figure src="/assets/a0dc27bcfade307c3388fbf4495caf09822f1c470b31f51e4ab8b2f3141ad4b2-Screenshot_2025-08-26_at_13.26.55.png" alt="" border />

3. Click "**Generate description**".
4. Provide a prompt for the diagram description generation or leave it blank.

<Figure src="/assets/d67f60bef69ff01dee14ea671985d417e30f59176c487790ac95734af3e4206a-Screenshot_2025-08-26_at_13.27.07.png" alt="" border />

5. Click "**Generate**".
6. The description will be automatically generated and inserted at the end of your document.

<Figure src="/assets/53f753a60946405d084cc011cb96e3c20d566de6d047de01d2dc6e1bb33ee8c2-Screenshot_2025-08-26_at_13.27.14.png" alt="" border />

============================================================
# PAGE: Eraserbot (CI integration)
SOURCE_URL: https://docs.eraser.io/eraserbot
ORIGINAL_FILE: eraserbot.md
============================================================

# Eraserbot (CI integration)

## What is Eraserbot?

![](/assets/0e762aac95a9589237234a28afc1ec54d2db658ea3bb0d38a5ca5dc2cda1c8ca-image.png)

Eraserbot helps you **generate and maintain up-to-date diagrams based on your codebase as it evolves**. It allows you to visualize infrastructure, system architecture, data models, API flows, application logic, and more, ensuring that your diagrams always stay in sync with your latest changes.

## Prerequisites

There are two requirements to use Eraserbot:

* Eraser must have access to your Git repo ([connect a repository](/connecting-git-repositories))
  * GitHub and GitLab are supported. Azure DevOps support is coming soon.
* [Usage-based pricing](/usage-based-pricing) must be enabled

## Setting up a monitor

![](/assets/84fc2289d8b2640ba37b71e24f2eb7acae275b28f7177d314e6f8932bfea2199-image.png)

1. On the [Eraserbot](https://app.eraser.io/dashboard/eraserbot) page, click "New monitor"
2. Fill out necessary information including the diagram prompt and generate the diagram
3. (Optional) Adjust the prompt or files used and re-generate the diagram as necessary.
4. (Optional) Click the "Edit" button and directly change the diagram syntax as necessary.
5. Click "Save monitor"

## Open PRs

![](/assets/f6e93f5f16e66cbbaf376768765aca4e8f9b3f72541e7c55f2cbb0af53553e0c-image.png)

1. When a PR is opened, if there are any monitors that are monitoring files that were edited in the PR, Eraserbot will leave a comment of the updated diagram on the PR within 1-2 minutes.
   1. If a PR changes monitored files but the changes are not relevant to the diagram, it will not update the diagram but still leave a comment (no credits are consumed in this case).
2. (Optional) If the user wants to make additional changes on top of the diagram generated by Eraserbot, the user can do the following:
   1. Open the monitor either via the [Eraserbot page](https://app.eraser.io/dashboard/eraserbot) or the monitor link in the PR
   2. Click on "Open PRs" and select the relevant PR (in case there are multiple open PRs)
   3. Click "Edit" to change the diagram syntax, and then "Done"
   4. Click "Save diagram to PR"
   5. This will add a history item to the PR history
3. (Optional) After the PR is opened, if there are subsequent commits that require the diagram to be re-drawn, the user can trigger a regeneration by doing the following:
   1. Open the monitor either via the [Eraserbot page](https://app.eraser.io/dashboard/eraserbot) or the monitor link in the PR
   2. Click on "Open PRs" and select the relevant PR (in case there are multiple open PRs)
   3. Click "Regenerate"
   4. Once completed (can take ~1 minute) a history item will be added to the PR history
4. When a PR is merged, the monitor's diagram will be updated.
   1. Previous versions of the monitor can be viewed by clicking on "History" of the monitor.

## Editing a monitor

![](/assets/ddcccb55aae795bfc8348ea5ed605c57f8e5124c3cb4b2116d04fcf4dc499180-image.png)

1. On the [Eraserbot](https://app.eraser.io/dashboard/eraserbot) page, select an existing monitor.
2. Click "Edit"
3. You can change any of the below:
   1. Diagram prompt
   2. Files monitored
   3. Diagram syntax
4. (Optional) Depending on what you changed in the previous step, you may want to re-generate the diagram
5. Click "Save monitor"

## Monitor history

Previous versions of the monitor can be viewed by:

1. On the [Eraserbot](https://app.eraser.io/dashboard/eraserbot) page, select a monitor.
2. Click on "History"

## Billing

During the creation of a monitor, **AI credits** are consumed in each generation attempt.

After a monitor is opened, **API credits** are consumed. Credits are consumed only when a diagram is created either because a PR is opened and it contains code changes that require a diagram update or when the user manually re-generates a diagram in relation to an open PR. [Usage-based pricing](/usage-based-pricing) must be turned on.

<br />

============================================================
# PAGE: Git sync
SOURCE_URL: https://docs.eraser.io/git-sync
ORIGINAL_FILE: git-sync.md
============================================================

# Git sync

## What is Git Sync?

It is the easiest way to build and edit beautiful, visual docs that live in your repo. It is currently only available on GitHub repos (not GitLab or Azure DevOps repos).

## Use cases

* Add beautiful diagrams and visualizations to your README files.
* Use Eraser to collaboratively write RFCs, PRDs, and READMEs and save to GitHub.
* Use Eraser as a web-based markdown editor for all of your .md files in your repo.
* Provide a web interface for non-technical users to access engineering docs saved on GitHub.

## Features

* Pull all .md files from a GitHub repository into Eraser
* Embed diagrams drawn on Eraser as images into .md files
* Push changes made to .md files on Eraser to your GitHub repository
* Sync diagrams as .eraserdiagram files – a [freeform diagram](/freeform-diagrams)'s file holds its [JSON](/freeform-diagram-format)
* Specify a specific branch (e.g. `main`, `dev`, `feature`) to commit and push to

## Git sync quickstart

1. [Connect your git repository](/connecting-git-repositories) to Eraser.
2. On the Dashboard, you will now notice that the repository has been added to the sidebar (`shin-eraser/rec-engine` in the below example). Clicking on the repo, you'll see all the .md files have been pulled. .md files are pulled from the `main` (default) branch. This can take a few minutes depending on the number of files.

<Figure src="/assets/db753c2-image.png" alt="" border />

3. Open one of the files and make some changes.

<Figure src="/assets/6d398a1-image.png" alt="" border />

4. Select "Push" in order to push your changes to GitHub.

<Figure src="/assets/3b76260-image.png" alt="" border />

5. Select a branch to push to, or create a new branch. Change commit message as necessary and select "Commit & Push".

<Figure src="/assets/4314389-image.png" alt="" border />

6. Once pushing is complete, select "Open in GitHub" to confirm that your commit was pushed to GitHub.

<Figure src="/assets/f5197d7-image.png" alt="" border />

7. By default, you will land on the `main` (or your default branch). Make sure to switch to the branch that you committed to to confirm that your changes have been reflected.

<Figure src="/assets/1f3c497-image.png" alt="" border />

## Pushing to GitHub

After making edits to your .md file in Eraser, you can commit and push the changes to GitHub. You can specify the branch, add a commit message, and even create a PR from Eraser.

There are two ways to commit and push to GitHub from Eraser:

* Single file push
  * Push changes in a specific .md file
  * Trigger by clicking on "Push" in the file that you'd like to push
* Batch push
  * Push changes across ALL .md files in a repo
  * Trigger by clicking on "Push" in the repository folder on the dashboard

The below user flows are based on single file push. The same flows apply to batch push.

## How to push to GitHub

1. Click "Push" in the upper right.

<Figure src="/assets/947321c-image.png" alt="" border />

2. (Optional) Update the placeholder commit message.

<Figure src="/assets/ebc14e7-image.png" alt="" border />

3. Select an existing branch from the branch selector. Note that pushing to the `main` (default) may not be allowed if branch protection is turned on. You can also create a new branch and push to it.

<Figure src="/assets/c0ea278-image.png" alt="" border />

4. Click "Commit & Push".

<Figure src="/assets/28b0323-image.png" alt="" border />

## Creating a PR

(Optional) When you commit and push your changes to a target branch, you can also create a PR to merge the branch into the `main` branch.

1. In the "Push" modal, check the "Create PR" box.

<Figure src="/assets/1a9c26f-image.png" alt="" width="500px" border />

2. Add a PR Title (required) and PR Description (optional). Click "Commit and Create PR".

<Figure src="/assets/5e3dbdb-image.png" alt="" width="500px" border />

Common reasons for PR creation failure:

* There is already an outstanding PR from the same branch. You must delete the existing PR in order to create a new PR.
* You are committing and pushing directly to the `main` (default) branch. You cannot create a PR from the `main` branch into the `main` branch.

## Pulling from GitHub

You should pull from GitHub whenever there are upstream changes that were made outside of Eraser that you'd like to pull in.

There are two important facts regarding pulling:

* Pulling is always and only from the `main` branch
* Pulling will simply overwrite the Eraser file with what is in the `main` branch. There is no way to resolve merge conflicts.

And similar to pushing, there are two ways to pull from GitHub:

* Single file pull
  * Pull changes from a specific .md file
  * Trigger by clicking on "Pull" in the file that you'd like to pull
* Batch pull
  * Pull changes across all .md files in a repo
  * Trigger by clicking on "Pull" in the repository folder on the dashboard

## How to pull from GitHub

The below user flow is based on single file pull. The same flows apply to batch pull:

1. Click "Pull"

<Figure src="/assets/7f15f4e-image.png" alt="" border />

2. Click "Confirm". Pulling from GitHub will overwrite any existing note content in the file (canvas content is not impacted).

## Creating a new file

You are not limited to working only with .md files that are pulled from GitHub. It is possible to create a new file in Eraser, then commit and push to GitHub as a .md file.

1. On the dashboard, navigate to the GitHub repository folder that you're working with. Press the "New File" button on the lower left.

<Figure src="/assets/38f964c-image.png" alt="" border />

2. Provide a file path and file name. The file path is relative to the root of your repository and must start with `/`. Adding `.md` to your file name is optional, the file will be saved as a `.md` file regardless. Click "Create File".

<Figure src="/assets/c3ff81f-image.png" alt="" width="500px" border />

3. Once the new file is created and you are ready to commit and push to GitHub, press "Push" and complete the [Pushing to GitHub](#pushing-to-github)   flow to finalize.

## Frequently asked questions

## What is the GitHub sync for?

GitHub sync is perfect if you'd like to create, edit, and manage your markdown docs stored in GitHub using Eraser. Here are reasons why you may want to do this:

* Add beautiful Eraser diagrams to your docs
* Access and edit markdown files using a web-based WYSIWYG editor
* Use Eraser's real-time collaboration and commenting features
* Offer non-technical users a friendly web interface to interact with technical docs

Start with [Getting Started](/reference/getting-started) if you are new to Eraser.

## Can I specify a branch to push to?

Yes, you can specify any specific branch to push to, including the `main` (default) branch if branch protection is not turned on. Learn more about [Pushing to GitHub](#pushing-to-github).

## Can I specify a branch to pull from?

No. Currently you can only pull from the `main` branch. Learn more about [Pulling from GitHub](#pulling-from-github).

## How are diagrams represented in the markdown file? Where are they stored?

When markdown files are saved to GitHub, diagrams drawn in Eraser will be embedded as PNG images. The images are stored on your GitHub repo, under a root-level folder called `/.eraser`.

If you use diagram-as-code to create a diagram and embed it into the notes, the DSL syntax will not be saved to GitHub since the diagram is simply uploaded as a PNG file.

## Can I create a PR from Eraser?

Yes. When you push to a branch, you can optionally also create a PR. Learn more about [Pushing to GitHub](#pushing-to-github).

## Can I create a new file in GitHub from Eraser?

Yes. When you create a file from inside a GitHub repo folder, you will be asked to specify a file name and file path. Once that file is committed and pushed either via single file push or batch push, the new file will also exist on GitHub. Learn more about [Creating a new file](#creating-a-new-file).

## Can I resolve merge conflicts?

No, there is currently no way to resolve merge conflicts in Eraser. Pulling will simply overwrite your content in the note editor with what is on the `main` branch.

============================================================
# PAGE: MCP Server
SOURCE_URL: https://docs.eraser.io/mcp
ORIGINAL_FILE: mcp.md
============================================================

# MCP Server

## Introduction

The Eraser MCP server connects AI coding agents to Eraser, letting them generate, create, read, search, and update files, diagrams, folders, and presets in your Eraser workspace – all through the [Model Context Protocol](https://modelcontextprotocol.io/).

The remote server is hosted at `https://app.eraser.io/api/mcp` and uses OAuth for authentication. When you first connect, your MCP client will open a browser window to authorize access to your Eraser account.

## Capabilities

- **AI diagram generation** – Describe a system, flow, or architecture in natural language and have your agent generate a complete Eraser diagram with full control over styling, color, typeface, and layout direction
- **AI diagram editing** – Iteratively edit existing diagrams with natural language instructions
- **AI document generation and editing** – Generate a file's document from a prompt, then edit it with natural language instructions
- **Diagram export** – Render diagrams to PNG or JPEG with configurable theme, quality, and background, or export them as editable draw.io files
- **File management** – Create, list, read, update, search, and archive Eraser files with document and diagram content
- **Diagram management** – Create, read, update, and delete individual diagrams within files
- **Folder management** – Organize files into folders with full CRUD support
- **Preset management** – Create and manage AI presets, their rules, and the templates and references that shape generation style and terminology
- **Full-text search** – Search across files and diagrams in your workspace

See [Tools](#tools) for the full list.

## Authentication

The Eraser MCP server supports two authentication methods:

- **OAuth (recommended).** The default for the remote server, and what the setup instructions below use. No configuration needed – the first time your client connects, you'll be prompted to sign in with your Eraser account.
- **API key.** A token you pass explicitly. Use this for agentic pipelines, CI, and headless environments where no user is present to sign in, for clients that don't support OAuth (such as Microsoft Copilot Studio), or when actions should be attributed to your team rather than an individual. See [API key authentication](#api-key-authentication) below.

The two methods differ in billing and attribution: **OAuth** requests use the signed-in user's AI credits and are attributed to that user. **API key** requests use team-level credits and are attributed to the team.

## Installation and setup

The remote MCP server URL for all clients is:

```eraser
https://app.eraser.io/api/mcp
```

After adding the server, your client will prompt you to authenticate via OAuth in the browser. To authenticate with an API key instead, see [API key authentication](#api-key-authentication).

### Claude Code

```bash
claude mcp add --transport http eraser https://app.eraser.io/api/mcp
```

### Claude (claude.ai)

Open the [Eraser connector page](https://claude.ai/directory/connectors/eraser) and click Connect.

### ChatGPT

Open the [Eraser listing in the ChatGPT plugin directory](https://chatgpt.com/plugins/plugin_asdk_app_6a2b2378d5d08191a60062007d30f178) and click Install plugin.

### Cursor

Add to your Cursor MCP config (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "eraser": {
      "url": "https://app.eraser.io/api/mcp"
    }
  }
}
```

### Codex

**Using CLI**

```bash
codex mcp add eraser --url https://app.eraser.io/api/mcp
```

**Using Desktop App**

Open the [Eraser listing in the ChatGPT plugin directory](https://chatgpt.com/plugins/plugin_asdk_app_6a2b2378d5d08191a60062007d30f178) and click Install plugin.

### VS Code

Add to your VS Code MCP config (`.vscode/mcp.json`):

```json
{
  "inputs": [],
  "servers": {
    "eraser": {
      "url": "https://app.eraser.io/api/mcp",
      "type": "http"
    }
  }
}
```

### GitHub Copilot

Add to your VS Code `settings.json`:

```json
{
  "mcp": {
    "servers": {
      "eraser": {
        "url": "https://app.eraser.io/api/mcp",
        "type": "http"
      }
    }
  }
}
```

### Kiro

Add to your Kiro MCP config – `.kiro/settings/mcp.json` for a single workspace, or `~/.kiro/settings/mcp.json` to make it available across all workspaces:

```eraser
{
  "mcpServers": {
    "eraser": {
      "url": "https://app.eraser.io/api/mcp",
      "type": "http"
    }
  }
}
```

### Microsoft Copilot Studio

We recommend API key auth for Copilot Studio – see [API key authentication](#api-key-authentication) to generate a key.

1. Create or open an agent.
2. Go to **Tools** → **Add tool** → **New tool** → **Model Context Protocol**.
3. Fill in:
   - Server name: `Eraser MCP`
   - Server description: `Generate, edit, and manage Eraser diagrams and documents`
   - Server URL: `https://app.eraser.io/api/mcp`
   - Authentication: API key, with Type `Header` and Header name `Authorization`
4. Select **Create**, then open the Connection dropdown and select **Create new connection**.
5. In the connection field, paste your key with the `Bearer` prefix:

```eraser
   Bearer YOUR_API_KEY
```

6. Select **Create**, then **Add and configure**. The Eraser tools are now available to your agent.
7. Test the agent in the test panel to confirm the Eraser tools respond.
8. Select **Publish** and confirm.

#### Make available in Microsoft 365 Copilot

1. Go to the **Channels** tab and select **Microsoft 365 Copilot and Teams**.
2. Confirm **Make agent available in Microsoft 365 Copilot** is checked, use **Edit details** to set the display name, icon, and description, then **Save**.
3. **Save** again to submit for admin review.
4. Set availability: share directly with yourself or specific people and groups, or have an admin approve it to the org catalog.

The agent then appears in the Microsoft 365 Copilot app and Teams, where you select or @mention it in a chat.

## API key authentication

If OAuth doesn't fit your setup – pipelines, CI, clients without OAuth support – you can authenticate with an API key instead.

### Getting an API key

Obtain an API key from your [Eraser account settings](https://app.eraser.io/dashboard/all?settings=api-tokens). Treat it like a password – store it in a secrets manager or environment variable, not in checked-in config files. [Organization API tokens](/reference/api-token#organization-api-tokens) work too: pass `teamId` on every tool call (`list_teams` lists the teams). They can also edit the rules, templates, and references of the organization's own presets.

### Remote server

Pass the key as a bearer token on the `Authorization` header.

**Claude Code**

```bash
claude mcp add --transport http eraser https://app.eraser.io/api/mcp \
  --header "Authorization: Bearer YOUR_API_KEY"
```

**Cursor, VS Code, and other JSON-configured clients**

Add a `headers` block to the server entry. For example, in Cursor's `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "eraser": {
      "url": "https://app.eraser.io/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

The same `headers` block works in VS Code's `.vscode/mcp.json` and GitHub Copilot's `settings.json` alongside the existing `url` and `type` fields.

### Using an API key in CI

API keys let agents use Eraser in pipelines with no user present. For example, a GitHub Actions step that gives Claude Code access to Eraser:

```yaml
- name: Add Eraser MCP server
  run: |
    claude mcp add --transport http eraser https://app.eraser.io/api/mcp \
      --header "Authorization: Bearer ${{ secrets.ERASER_API_KEY }}"
```

Store the key as a repository or organization secret rather than hardcoding it in the workflow file.

## Tools

These are the tools the remote server gives your agent. Tools that start with `manually_` write the code or markdown you pass as-is, with no AI. Their counterparts without the prefix take a natural language instruction instead.

The local server (`@eraserlabs/eraser-mcp`) has its own, smaller set of tools.

### Diagrams

| Tool                      | Description                        |
| ------------------------- | ---------------------------------- |
| `list_diagrams`           | List the diagrams in a file        |
| `get_diagram`             | Get a diagram's code               |
| `create_diagram`          | Generate a diagram from a prompt   |
| `manually_create_diagram` | Add a diagram from your own code   |
| `update_diagram`          | Edit a diagram with an instruction |
| `manually_update_diagram` | Replace a diagram's code           |
| `delete_diagram`          | Delete a diagram                   |

### Documents

| Tool                       | Description                                   |
| -------------------------- | --------------------------------------------- |
| `get_document`             | Get a file's document as markdown             |
| `create_document`          | Generate a document from a prompt             |
| `manually_create_document` | Fill an empty document with your own markdown |
| `update_document`          | Edit a document with an instruction           |
| `manually_update_document` | Replace a document's markdown                 |
| `delete_document`          | Clear a document                              |

### Files

| Tool                   | Description                                               |
| ---------------------- | --------------------------------------------------------- |
| `list_files`           | List files, optionally in a folder                        |
| `get_file`             | Get a file's outline and diagram list                     |
| `create_file`          | Create an empty file or duplicate one                     |
| `update_file`          | Rename, move, or share a file, or fill it from a template |
| `manually_update_file` | Replace a file's document and diagram code                |
| `delete_file`          | Archive a file                                            |

### Folders

| Tool            | Description                                 |
| --------------- | ------------------------------------------- |
| `list_folders`  | List folders or find one by name            |
| `get_folder`    | Get a folder                                |
| `create_folder` | Create a folder                             |
| `update_folder` | Rename or move a folder, or share its files |
| `delete_folder` | Delete an empty folder                      |

### Search and export

| Tool              | Description                                                                  |
| ----------------- | ---------------------------------------------------------------------------- |
| `search`          | Search file contents, file names, or diagrams                                |
| `export_diagram`  | Export a diagram as PNG, JPEG, SVG, PDF, draw.io, Visio, PowerPoint, or BPMN |
| `export_document` | Export a document as markdown                                                |
| `export_file`     | Get a link to export a file as PDF in the app                                |

### Presets

| Tool            | Description                                     |
| --------------- | ----------------------------------------------- |
| `list_presets`  | List presets or find one by name                |
| `get_preset`    | Get a preset's rules, templates, and references |
| `create_preset` | Create an empty preset                          |
| `update_preset` | Rename a preset or make it the default          |
| `update_rules`  | Add, edit, or remove a preset's rules           |
| `delete_preset` | Delete an empty preset                          |

### Templates and references

| Tool                                  | Description                                              |
| ------------------------------------- | -------------------------------------------------------- |
| `get_template_or_reference`           | Get a template or reference file                         |
| `create_template_or_reference`        | Create a template or reference and attach it to a preset |
| `update_template_or_reference`        | Rename a template or reference                           |
| `add_or_remove_template_or_reference` | Attach an existing file to a preset, or detach it        |
| `publish_template_or_reference`       | Publish a new version of a template or reference         |

### Account

| Tool          | Description                   |
| ------------- | ----------------------------- |
| `get_me`      | Get the current user and team |
| `list_teams`  | List your teams               |
| `select_team` | Set the active team           |

## FAQ

**Is it free?**

Yes. The Eraser MCP server is free to use and subject to the same free tier limits as in-app usage.

**What can the Eraser MCP do?**

With the Eraser MCP, agents can generate diagrams and documents from natural language, create and manage files in your Eraser workspace, and read or update existing diagrams and documents. See [Tools](#tools) above for the full list.

**Which server and auth method should I use?**

The remote server with OAuth is recommended for most users. It requires no installation and authenticates securely via your Eraser account. [API key auth](#api-key-authentication) and the local server are better suited for agentic pipelines where users may not have their own Eraser accounts, or for environments that don't support OAuth.

**Does it support API key authentication?**

Yes. See [API key authentication](#api-key-authentication) for setup examples, and [Authentication](#authentication) for how billing and attribution differ from OAuth.

**Does it support a local MCP server?**

Yes. The local server is available as [`@eraserlabs/eraser-mcp`](https://www.npmjs.com/package/@eraserlabs/eraser-mcp) on npm and uses API key authentication. Replace `your_api_key` with your key from [Eraser account settings](https://app.eraser.io/dashboard/all?settings=api-tokens).

_Claude Code:_

```bash
claude mcp add eraser --env ERASER_API_KEY=your_api_key -- npx -y @eraserlabs/eraser-mcp
```

_Cursor / VS Code / GitHub Copilot_ – add to your MCP config:

```json
{
  "mcpServers": {
    "eraser": {
      "command": "npx",
      "args": ["-y", "@eraserlabs/eraser-mcp"],
      "env": {
        "ERASER_API_KEY": "your_api_key"
      }
    }
  }
}
```

**Where are files and diagrams saved?**

All files and diagrams are saved to your Eraser account and accessible from the Eraser app.

**Who can access files I've generated?**

With OAuth, files are created under your identity and are private by default. With an API key, files are created under the team and attributed to the team rather than an individual user. In either case, you can change the access level and link sharing settings at any time, either in the Eraser app or via the `update_file` tool.

**Does it use AI credits?**

Yes. Calls that involve AI generation will use AI credits from your Eraser account.

**Something missing?**

Reach out to the Eraser team at [hello@eraser.io](mailto:hello@eraser.io).

============================================================
# PAGE: Using the AI agent integrations
SOURCE_URL: https://docs.eraser.io/using-ai-agent-integrations
ORIGINAL_FILE: using-ai-agent-integrations.md
============================================================

# Using the AI agent integrations

## What is it?

Eraser's Agent Integrations allow AI coding assistants to create architecture diagrams, flowcharts, sequence diagrams, ERDs, and more–all without leaving your IDE.

There are two ways to integrate:

* **MCP Server**: A Model Context Protocol server for deeper integration with MCP-compatible agents
* **Agent Skills**: A lightweight installation that teaches your AI assistant how to generate Eraser diagrams

Both methods call Eraser's API to produce rendered diagram images:

* **MCP Server** can use either:
  * `/render/elements` – Render agent-generated Eraser syntax
  * `/render/prompt` – Send a natural language prompt directly, and Eraser generates and renders the diagram
* **Agent Skills** use `/render/elements` – The agent generates [Eraser syntax](/diagram-as-code), then renders it

## Quick Install

### Option 1: MCP Server

For MCP-compatible agents, add the following to your `mcp.json` configuration:

```json
{
  "mcpServers": {
    "eraser": {
      "type": "http",
      "url": "https://app.eraser.io/api/mcp"
    }
  }
}
```

<Callout kind="note" title="Source">
View the source on GitHub: [eraserlabs/eraser-io/packages/eraser-mcp](https://github.com/eraserlabs/eraser-io/tree/main/packages/eraser-mcp)

You need to be authorized into Eraser to use the MCP.
</Callout>

### Option 2: Agent Skills

Run this command to install the Eraser skill for your AI coding agent:

```bash
npx skills install eraserlabs/eraser-io
```

This works with Claude Code, Cursor, and other agents that support the skills framework.

<Callout kind="note" title="Source">
View the source on GitHub: [eraserlabs/eraser-io/skills](https://github.com/eraserlabs/eraser-io/tree/main/skills)

**Note:** The `ERASER_API_TOKEN` is optional but recommended for the skills. See the [API Key](#api-key)  section for details.
</Callout>

***

## How It Works

When you ask your AI agent to create a diagram, here's what happens:

![](/assets/c94c4ff017392a96080e2c134f2c617ffd719fb92dafb8b4cebc37a2f9ded423-image.png)

1. You describe the diagram you want in natural language
2. The AI agent processes your request:
   * **MCP Server**: Can call `/render/elements` (with syntax) or `/render/prompt` (with natural language)
   * **Skills**: The agent generates [Eraser syntax](/diagram-as-code) and calls `/render/elements`
3. Eraser returns a rendered diagram image link

The agent can generate any diagram type supported by Eraser:

* **Architecture diagrams** - Cloud infrastructure, system design
* **Sequence diagrams** - API flows, authentication sequences
* **Flowcharts** - Process flows, decision trees
* **Entity relationship diagrams (ERD)** - Database schemas
* **BPMN diagrams** - Business processes, swimlane diagrams

## Example Requests

Here are some prompts you can try with your AI coding agent:

<Callout kind="note" title="Prompts">
"Create an architecture diagram for this codebase"

"Diagram the microservices architecture showing how the auth service, API gateway, and database interact in my codebase"

"Create a sequence diagram for the checkout process"

"Diagram the API request lifecycle from client to database here"

"Diagram the CI/CD pipeline for this project"

"Generate a decision tree for the error handling logic"

"Create an ERD for the database schema in this project"

"Diagram the relationships between User, Order, and Product tables"
</Callout>

## Example Responses

When your AI agent generates a diagram, you'll receive a structured response. The format varies slightly between Skills and MCP Server.

### MCP Server Response

The MCP Server returns a structured response with:

1. **Image URL** - Direct link to the rendered diagram image
2. **Editor URL** - Link to edit the diagram in Eraser
3. **Diagram Code** - The generated Eraser DSL syntax

```json
{
  "imageUrl": "https://app.eraser.io/workspace/...",
  "editUrl": "https://app.eraser.io/workspace/...",
  "code": "User [icon: user]\nAPI Gateway [icon: aws-api-gateway]\n..."
}
```

### Skills Response

The Skills response includes:

1. **Diagram Image URL** - The rendered diagram image displayed inline
2. **Editor Link** - A direct link to open and edit the diagram in the Eraser editor
3. **Sources** - A list of files or resources that were analyzed (if applicable)
4. **Diagram Code** - The Eraser DSL syntax in a code block for reference
5. **Learn More** - A link to Eraser documentation

![](/assets/27cbb3db90c2e095b546dae28c6f6fdb8dbd53213c7d352f08285423dc6c4884-image.png)

## API Key

### Do You Need One?

For Skills: An API key is **optional for basic usage** but **recommended for production use or getting high-quality diagrams**.

For MCP: OAuth is the recommended method. 

### Without an API Key

* Diagrams include a small Eraser watermark
* Lower resolution output

### With an API Key

* **No watermarks** - Clean, professional diagrams
* **Higher resolution** - Crisp images for presentations and documentation
* **Usage tracking** - Monitor your team's diagram generation

### Getting an API Key

<Callout kind="note" title="Paid plan required">
API tokens require a paid subscription. You cannot create tokens on the free plan.
</Callout>

1. [Sign up](https://app.eraser.io/auth/sign-up) or log in with Eraser.
2. Upgrade to a paid plan by navigating to **Settings** → **[Plans & Billing](https://app.eraser.io/dashboard/all?settings=plans)** from the dashboard
3. Navigate to **Settings** → **[API Tokens](https://app.eraser.io/dashboard/all?settings=api-tokens)** from the dashboard.
4. Click **Generate new token** to create an API key
5. Copy the token and add it to your configuration:
   * **MCP Server**: Add to your `mcp.json` configuration as `ERASER_API_TOKEN`
   * **Skills**: Set as an environment variable `ERASER_API_KEY` or add to a `.env` file in your project root

<Callout kind="note" title="Pricing">
API usage and pricing details are included in Eraser's [usage-based pricing](https://www.eraser.io/pricing).
</Callout>

## Editing a Diagram

Each generated diagram includes a link to open it in the Eraser editor. From there, you can edit the diagram by:

* Modifying the DSL code directly or
* Making AI requests to update it or
* Making drag-and-drop edits

The free plan is limited to 3 files. Get access to unlimited files and more with a paid subscription.

***

[Contact us](https://www.eraser.io/enterprise) for enterprise usage and pricing.

<br />

============================================================
# PAGE: Using the VS Code extension
SOURCE_URL: https://docs.eraser.io/using-the-vs-code-extension
ORIGINAL_FILE: using-the-vs-code-extension.md
============================================================

# Using the VS Code extension

## Installing the VS code extension

1. Search for the [Eraser extension](https://marketplace.visualstudio.com/items?itemName=EraserLabs.eraserlabs) on the VS Code marketplace
2. "Install" the extension

## What is the VS Code extension?

* This extension applies to `.eraserdiagram` files
* Preview Eraser diagrams while editing diagram code
* Create new `.eraserdiagram` files

## Creating a new Eraser diagram file

1. Create a blank file with the `.eraserdiagram` extension
2. Open the blank file
3. Select among available diagram types
4. Write diagram code (learn diagram-as-code syntax)

## Viewing and editing an existing Eraser diagram file

1. Open an existing `.eraserdiagram` file. By default, the diagram preview will show.
2. Click on the "Edit" icon to open code editor.
3. Edit diagram code (learn diagram-as-code syntax)

## Diagram syntax

* The first line of the diagram code in the `.eraserdiagram` file determines diagram type, which are:
  * `cloud-architecture-diagram` 
  * `entity-relationship-diagram` 
  * `sequence-diagram` 
  * `flow-chart` 
* Learn the syntax for each diagram type
  * [Cloud Architecture Diagrams](/cloud-architecture-diagrams)
  * [Entity Relationship Diagrams (ERD)](/entity-relationship-diagrams)
  * [Sequence Diagrams](/sequence-diagrams)
  * [Flow Charts](/flow-charts)

============================================================
# PAGE: API Token
SOURCE_URL: https://docs.eraser.io/reference/api-token
ORIGINAL_FILE: reference\api-token.md
============================================================

# API Token

API tokens are required to access the Eraser API. Tokens are provisioned per team and access is limited to **[paid teams](https://www.eraser.io/pricing)**.

### How to get an API token

1. [Sign up](https://app.eraser.io/auth/sign-up) to Eraser. You will create a team during the sign up process.
2. Upgrade to a [Paid plan](https://app.eraser.io/dashboard/all/?settings=plans). Learn more about [Eraser pricing](https://www.eraser.io/pricing).
3. Open team settings.

<Figure src="/assets/52b1ac6-image.png" alt="" width="200px" />

4. Select [API Token](https://app.eraser.io/dashboard/all?settings=api-tokens) and click on "Generate Token".

<Figure src="/assets/6ccead0-image.png" alt="" border />

5. Include API token as a **bearer token** in API request headers. Here is an example:

```eraser
curl --location --request POST 'https://app.eraser.io/api/render/prompt' \
--header 'Authorization: Bearer YOUR_API_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
    "text": "Draw a data model for a Twitter clone"
}'
```

### Deleting a token

Delete a token from the same [API Token](https://app.eraser.io/dashboard/all?settings=api-tokens) settings page. Requests using it fail straight away, and every [embed](/reference/embedding) it created stops working.

### Organization API tokens

Org admins can generate an organization API token from **API tokens** in the [Organization Dashboard](/organizations). One token works on every team in the organization:

* Name the team with `teamId` – in the query string for `GET` requests, in the JSON body otherwise. Requests for a specific file, folder, or AI request don't need it.
* [`GET /api/teams`](/reference/list-teams) lists the teams the token can act on, with their ids.
* Render calls are billed to the team you name.
* On the [MCP server](/mcp), pass `teamId` on every tool call. Organization tokens can also edit the rules, templates, and references of the organization's own presets.

============================================================
# PAGE: Archive a file
SOURCE_URL: https://docs.eraser.io/reference/archive-file
ORIGINAL_FILE: reference\archive-file.md
============================================================

# Archive a file

`DELETE https://app.eraser.io/api/files/{fileId}`

## Example request

```bash
curl --location --request DELETE 'https://app.eraser.io/api/files/abc123' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "archived": true,
  "fileUrl": "https://app.eraser.io/workspace/abc123"
}
```

## Path parameters

- `fileId` (string, required) – ID of the file to archive

## Responses

### 200 – The file was archived successfully

- `archived` (boolean, required) – Whether the file was archived
- `fileUrl` (string, required) – URL of the archived file

```json
{
  "archived": true,
  "fileUrl": "https://app.eraser.io/workspace/abc123"
}
```

### 400 – Invalid file ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized


### 500 – Internal server error

============================================================
# PAGE: Create a diagram in a file
SOURCE_URL: https://docs.eraser.io/reference/create-diagram
ORIGINAL_FILE: reference\create-diagram.md
============================================================

# Create a diagram in a file

`POST https://app.eraser.io/api/files/{fileId}/diagrams`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files/abc123/diagrams' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "diagramType": "flowchart-diagram",
    "code": "Start > End"
}'
```

## Example response

```json
{
  "id": "diag2",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=diag2&layout=canvas",
  "diagramType": "flowchart-diagram",
  "code": "Start > End",
  "updatedAt": "2025-07-15T09:30:00.000Z"
}
```

## Path parameters

- `fileId` (string, required) – ID of the file to add the diagram to

## Request body

- `diagramType` (string, required) – Type of diagram to create
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `code` (string) – Eraser DSL code for the diagram. If omitted, creates an empty diagram.

## Responses

### 200 – The created diagram

- `id` (string, required) – Unique identifier for the diagram
- `diagramUrl` (string, required) – URL to view the diagram in the Eraser canvas
- `diagramType` (string, required) – Type of the diagram
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `code` (string, required) – Eraser DSL code for the diagram
- `updatedAt` (string, required) – ISO 8601 timestamp of when the diagram was last updated

```json
{
  "id": "string",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
  "diagramType": "sequence-diagram",
  "code": "string",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

### 400 – Invalid file ID or missing diagramType

### 401 – Missing or invalid bearer token

### 403 – Unauthorized


### 500 – Internal server error

============================================================
# PAGE: Create an embed token
SOURCE_URL: https://docs.eraser.io/reference/create-embed-token
ORIGINAL_FILE: reference\create-embed-token.md
============================================================

# Create an embed token

`POST https://app.eraser.io/api/embedTokens`

Create a URL that shows a read-only Eraser file or diagram in an iframe. Viewers don't need an Eraser account.

Call this from your server, never from the browser – the request carries your API token. See [Embedding files and diagrams](/reference/embedding) for choosing what to show, how long an embed lasts, and how to revoke one.

## Example request

```bash
curl --location 'https://app.eraser.io/api/embedTokens' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "fileId": "abc123",
    "content": [{ "type": "diagram", "id": "def456" }],
    "expiresIn": "1h",
    "theme": "dark"
}'
```

## Example response

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "embedUrl": "https://app.eraser.io/embed?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": 1790000000000
}
```

## Showing the embed

Put `embedUrl` in an iframe's `src`:

```html
<iframe src="EMBED_URL" width="100%" height="600" style="border: 0" title="Architecture diagram"></iframe>
```

## Request body

- `fileId` (string, required) – ID of the file to embed, or of the file that holds the diagram or figure to embed – the part of the file's URL after /workspace/, or the id returned by List files. Private, archived, template and reference files can't be embedded.
- `content` (object[]) – What to show. Leave it out to embed the whole file, or list a diagram to embed just that diagram. Takes 1–20 items; an empty array is rejected. Several items are shown together, where they sit in the file.
  - `type` (string, required) – "diagram" and "figure" show one diagram or figure. "canvas" shows everything on the file's canvas.
    Allowed values: `canvas`, `figure`, `diagram`
  - `id` (string) – Required for "figure" and "diagram". Embedding files and diagrams explains where to find each one.
- `expiresIn` (string | integer) – When the embed stops working. Either a duration from now – a whole number followed by s, m, h, d or w, such as "6h" – or an absolute time as a Unix timestamp in milliseconds. Defaults to "1d".
- `theme` (string) – Select "light" or "dark" theme. Defaults to "light".
  Allowed values: `light`, `dark`
- `footer` (string) – Whether to show the footer with the Eraser logo and the file title. "auto" (default) shows it on file embeds and hides it on diagram and figure embeds. When the footer is hidden, the file title isn't sent to the viewer at all.
  Allowed values: `auto`, `always`, `never`
- `titleLink` (boolean) – Whether the file title in the footer links to the file in Eraser. Defaults to true. The link only works for viewers who can already open the file in Eraser.

## Responses

### 200 – The embed URL

- `token` (string) – The signed embed token. embedUrl already contains it, so most integrations never use it on its own.
- `embedUrl` (string) – The URL to put in an iframe. Anyone who has it can view the embed until it expires.
- `expiresAt` (integer) – When the embed stops working, as a Unix timestamp in milliseconds.

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "embedUrl": "https://app.eraser.io/embed?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": 1790000000000
}
```

### 400 – Invalid request body, or a figure or diagram ID that isn't in the file

### 401 – Missing or invalid bearer token

### 403 – The token is deleted or lacks the embedToken:create scope

### 404 – No embeddable file with this ID in the token's team (for an organization token, in any team of its organization) – it doesn't exist, belongs to another team, or is private, archived, a template or a reference

### 429 – More than 20,000 requests in an hour from this token. Retry after the number of seconds in the Retry-After header.

### 500 – Internal server error

============================================================
# PAGE: Create a file
SOURCE_URL: https://docs.eraser.io/reference/create-file
ORIGINAL_FILE: reference\create-file.md
============================================================

# Create a file

`POST https://app.eraser.io/api/files`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "title": "My File",
    "document": "# Hello\n\nThis is a test."
}'
```

An example request with **diagram elements**:

```bash
curl --location 'https://app.eraser.io/api/files' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "title": "Diagram File",
    "elements": [
        {
            "type": "diagram",
            "diagramType": "sequence-diagram",
            "code": "A > B: Hello"
        }
    ]
}'
```

## Example response

```json
{
  "id": "abc123",
  "fileUrl": "https://app.eraser.io/workspace/abc123",
  "title": "My File",
  "author": "api",
  "folderId": null,
  "createdAt": "2025-07-15T09:30:00.000Z",
  "updatedAt": "2025-07-15T09:30:00.000Z",
  "linkAccess": "no-link-access",
  "content": {
    "elements": [],
    "document": "# Hello\n\nThis is a test."
  }
}
```

## Request body

- `teamId` (string) – The team to act on. Required with an organization API token; team tokens can omit it.
- `title` (string) – Title of the file. Defaults to "Untitled".
- `folderId` (string) – ID of the folder to place the file in
- `document` (string) – Markdown content for the file's document. Supports diagram code blocks (e.g., ```sequence-diagram) which are converted to embedded diagrams.
- `linkAccess` (string) – Link access setting for the file. See https://docs.eraser.io/sharing-a-file for more information.
  Allowed values: `no-link-access`, `anyone-with-link-can-edit`, `publicly-viewable`, `publicly-editable`, `sso-readable`, `sso-editable`
- `elements` (object[]) – Canvas elements to add to the file (diagrams, shapes, etc.)
  - `type` (string, required) – Type of the element (e.g., "diagram", "rectangle", "ellipse")
  - `diagramType` (string) – Type of diagram. Required when `type` is "diagram".
    Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
  - `code` (string) – Eraser DSL code for the diagram. Only applicable when `type` is "diagram".
  - `x` (number) – X position on the canvas
  - `y` (number) – Y position on the canvas
  - `width` (number) – Width of the element
  - `height` (number) – Height of the element

## Responses

### 200 – The created file with its content

### 400 – Invalid request body

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 500 – Internal server error

============================================================
# PAGE: Create a folder
SOURCE_URL: https://docs.eraser.io/reference/create-folder
ORIGINAL_FILE: reference\create-folder.md
============================================================

# Create a folder

`POST https://app.eraser.io/api/folders`

## Example request

```bash
curl --location 'https://app.eraser.io/api/folders' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "name": "Design Docs"
}'
```

An example request with **explicit order and parent**:

```bash
curl --location 'https://app.eraser.io/api/folders' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "name": "Subfolders",
  "parentFolderId": "xK9mPq2vR",
  "order": 3
}'
```

## Example response

```json
{
  "id": "xK9mPq2vR"
}
```

## Request body

- `teamId` (string) – The team to act on. Required with an organization API token; team tokens can omit it.
- `name` (string) – Folder name
- `parentFolderId` (string | null) – Parent folder ID, or null for root-level
- `order` (integer) – Sort order among siblings. Auto-assigned if omitted.

## Responses

### 200 – The created folder ID

- `id` (string, required) – ID of the created folder

```json
{
  "id": "string"
}
```

### 400 – Invalid request body

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 500 – Internal server error

============================================================
# PAGE: Delete a diagram
SOURCE_URL: https://docs.eraser.io/reference/delete-diagram
ORIGINAL_FILE: reference\delete-diagram.md
============================================================

# Delete a diagram

`DELETE https://app.eraser.io/api/files/{fileId}/diagrams/{diagramId}`

## Example request

```bash
curl --location --request DELETE 'https://app.eraser.io/api/files/abc123/diagrams/diag1' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "deleted": true,
  "fileUrl": "https://app.eraser.io/workspace/abc123"
}
```

## Path parameters

- `fileId` (string, required) – ID of the file containing the diagram
- `diagramId` (string, required) – ID of the diagram to delete

## Responses

### 200 – The diagram was deleted successfully

- `deleted` (boolean, required) – Whether the diagram was deleted
- `fileUrl` (string, required) – URL of the file that contained the diagram

```json
{
  "deleted": true,
  "fileUrl": "https://app.eraser.io/workspace/abc123"
}
```

### 400 – Invalid file ID or diagram ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – File or diagram not found

### 500 – Internal server error

============================================================
# PAGE: Delete a folder
SOURCE_URL: https://docs.eraser.io/reference/delete-folder
ORIGINAL_FILE: reference\delete-folder.md
============================================================

# Delete a folder

`DELETE https://app.eraser.io/api/folders/{folderId}`

## Example request

```bash
curl --location --request DELETE 'https://app.eraser.io/api/folders/xK9mPq2vR' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

An example request with **recursive** to delete all children:

```bash
curl --location --request DELETE 'https://app.eraser.io/api/folders/xK9mPq2vR?recursive=true' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "success": true
}
```

## Path parameters

- `folderId` (string, required)

## Query parameters

- `recursive` (string) – Delete all child folders and archive their workspaces. Defaults to false.
  Allowed values: `true`, `false`

## Responses

### 200 – Delete successful

- `success` (boolean, required)

```json
{
  "success": true
}
```

### 400 – Invalid folder ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – Folder not found

### 500 – Internal server error

============================================================
# PAGE: Embedding files and diagrams
SOURCE_URL: https://docs.eraser.io/reference/embedding
ORIGINAL_FILE: reference\embedding.md
============================================================

# Embedding files and diagrams

Show a read-only Eraser file or diagram in your own product, internal portal or docs site. Viewers don't need an Eraser account. For Notion or Confluence, use the [Notion](/using-the-notion-integration) or [Confluence](/using-the-confluence-integration) integration instead.

## How it works

1. Your server calls [Create an embed token](/reference/create-embed-token) with an [API token](/reference/api-token) and the file or diagram to show.
2. Eraser returns an `embedUrl`.
3. Your page puts `embedUrl` in an iframe.

```bash
curl --location 'https://app.eraser.io/api/embedTokens' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "fileId": "abc123",
    "content": [{ "type": "diagram", "id": "def456" }],
    "expiresIn": "1h"
}'
```

```html
<iframe src="EMBED_URL" width="100%" height="600" style="border: 0" title="Architecture diagram"></iframe>
```

Call the endpoint from your backend – the request carries your API token. Creating a new URL on every page view is fine; the limit is 20,000 requests an hour per token.

## Choose what to show

- **A file** – send only `fileId`. The embed shows the file's canvas, not its document.
- **A diagram** – add `{ "type": "diagram", "id": "<diagramId>" }` to `content`, with `fileId` set to the file that holds it.
- **A figure** – the same, with `"type": "figure"`. The embed shows the figure and everything inside it.

`content` takes up to 20 items. Several items are shown together, where they sit in the file. The embed fits its content to the iframe and refits when the iframe is resized.

### Finding IDs

- **File** – the part of the file's URL after `/workspace/`, or the `id` from [List files](/reference/list-files).
- **Diagram** – select it and choose **Copy link**. The ID is the `diagram` value in the link (`/workspace/<fileId>?diagram=<diagramId>`). [List diagrams in a file](/reference/list-diagrams) returns the same IDs.
- **Figure** – select it and choose **Copy link**. The ID is the `figure` value in the link (`/workspace/<fileId>?figure=<figureId>`).

An ID that isn't in the file fails with a `400`.

## Appearance

- **`theme`** – `light` (default) or `dark`, whatever the viewer's own setting.
- **`footer`** – the Eraser logo and the file title. `auto` (default) shows it on file embeds only; `always` and `never` override that. When it's hidden, the file title isn't sent to the viewer.
- **`titleLink`** – links the footer title to the file in Eraser. Defaults to `true`; turn it off for viewers outside your team.

Viewers can pan and zoom, but can't edit, comment, copy or export.

## Expiry

`expiresIn` takes a duration such as `"15m"`, `"12h"` or `"2w"` (units `s`, `m`, `h`, `d`, `w`), or a Unix timestamp in milliseconds. It defaults to `"1d"`, and the response's `expiresAt` gives the exact time. Anyone with the URL can view the embed until then, so keep expiries short.

Each load reads the file as it is then. An open embed doesn't update live.

## Revoking

Eraser doesn't store embeds, so there's nothing to delete one by one. Delete the API token that created an embed – in [Settings → API Token](https://app.eraser.io/dashboard/all?settings=api-tokens) for a team token, or the [Organization Dashboard](/organizations) for an organization token – and every embed it created stops working. Use a separate token for each integration so you can revoke one without the others.

An embed also stops working if its file is made private, archived, deleted, moved to another team, or turned into a template or reference. An embed created with an organization token also stops working if the file's team leaves that organization. If a selected diagram or figure is deleted, the embed shows a notice in its place rather than more of the file. Expired and revoked embeds show "This embed is unavailable."

## Requirements

- A team or [organization](/reference/api-token#organization-api-tokens) API token, which needs a paid plan.
- On private cloud, use your own Eraser host instead of `app.eraser.io`.

============================================================
# PAGE: Export a diagram
SOURCE_URL: https://docs.eraser.io/reference/export-diagram
ORIGINAL_FILE: reference\export-diagram.md
============================================================

# Export a diagram

`POST https://app.eraser.io/api/export/diagram`

Export a diagram that is **already stored in an Eraser file**, in the formats of the app's Export menu: PNG, JPEG or SVG images, or draw.io, Visio, PowerPoint, BPMN or PDF files. Google Slides export is only in the app.

By default the export is the response body, with the format's `Content-Type` and a `<diagramId>.<extension>` download name, and nothing is stored. Pass `returnAs: "url"` to store the export instead and get back `{ format, url }`. The link expires after 1 hour by default; see `urlSettings`.

The file must belong to the token's team (for an organization token, to any team in its organization) and must not be archived or private.

## Formats

| `format` | Plan | Diagram types | File | `Content-Type` |
| --- | --- | --- | --- | --- |
| `png` (default) | Any | Any | `.png` | `image/png` |
| `jpeg` | Any | Any | `.jpeg` | `image/jpeg` |
| `svg` | Any | Any | `.svg` | `image/svg+xml` |
| `bpmn` | Any | BPMN | `.bpmn` | `application/xml` |
| `drawio` | Paid | Any | `.drawio` | `application/xml` |
| `visio` | Paid | Cloud architecture, flowchart, freeform, BPMN | `.vsdx` | `application/vnd.ms-visio.drawing` |
| `powerpoint` | Paid | Any | `.pptx` | `application/vnd.openxmlformats-officedocument.presentationml.presentation` |
| `pdf` | Paid | Any | `.pdf` | `application/pdf` |

- A paid format on a free plan returns `402`. `visio` and `bpmn` return `400` for other diagram types, naming the diagram's type.
- `imageQuality` applies to PNG and JPEG; `background` to PNG, JPEG and SVG.
- `pdf` prints the one diagram the way **Export → PDF** prints a selection in the app. A PDF of the whole canvas exports only from the app.

## Example requests

Save the diagram to a **PNG file**:

```bash
curl --location 'https://app.eraser.io/api/export/diagram' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--output diagram.png \
--data '{
    "fileId": "abc123",
    "diagramId": "def456"
}'
```

Save the diagram as **SVG** with a solid background:

```bash
curl --location 'https://app.eraser.io/api/export/diagram' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--output diagram.svg \
--data '{
    "fileId": "abc123",
    "diagramId": "def456",
    "format": "svg",
    "background": true
}'
```

Export as **draw.io** on a dark background:

```bash
curl --location 'https://app.eraser.io/api/export/diagram' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--output diagram.drawio \
--data '{
    "fileId": "abc123",
    "diagramId": "def456",
    "format": "drawio",
    "theme": "dark"
}'
```

Store the export and get **a link** back:

```bash
curl --location 'https://app.eraser.io/api/export/diagram' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "fileId": "abc123",
    "diagramId": "def456",
    "imageQuality": 3,
    "returnAs": "url"
}'
```

## Example response

With `returnAs: "url"`:

```json
{
  "format": "png",
  "url": "https://IMAGE-SITE-URL/IMAGE-NAME.png"
}
```

## Request body

- `fileId` (string, required) – ID of the file that holds the diagram.
- `diagramId` (string, required) – ID of the diagram to export. List the diagrams in a file with `GET /api/files/{fileId}/diagrams`.
- `format` (string) – Export format. Defaults to "png". "drawio", "visio", "powerpoint" and "pdf" need a paid plan. "visio" supports cloud architecture, flowchart, freeform and BPMN diagrams; "bpmn" supports BPMN diagrams only.
  Allowed values: `png`, `jpeg`, `svg`, `drawio`, `visio`, `powerpoint`, `bpmn`, `pdf`
- `returnAs` (string) – "file" (default) returns the export as the response body, named `<diagramId>.<extension>`, and stores nothing. "url" stores the export and returns a link to it, which expires after 1 hour by default; see `urlSettings`.
  Allowed values: `file`, `url`
- `theme` (string) – Select "light" or "dark" theme. Defaults to "light". Ignored when `format` is "pdf".
  Allowed values: `light`, `dark`
- `imageQuality` (integer) – Image quality/resolution multiplier. Use 1 (low), 2 (medium), or 3 (high). Defaults to 2. Applies to "png" and "jpeg" only.
  Allowed values: `1`, `2`, `3`
- `background` (boolean) – Select transparent (false) or solid (true) background. Defaults to false. Applies to "png", "jpeg" and "svg" only.
- `urlSettings` (object) – Controls the link returned when `returnAs` is "url". By default it is an expiring link (1 hour, unless your team or organization sets another default).
  - `access` (string, required) – "public" returns a permanent link. "token" returns a link that expires after `ttl`. Teams and organizations can turn off public links.
    Allowed values: `public`, `token`
  - `ttl` (integer | string) – Only with `access: "token"`. Seconds (e.g. 3600) or a duration such as "6h", "5d" or "2w", up to 365d.

## Responses

### 200 – The exported diagram

- `format` (string) – The format the diagram was exported in.
  Allowed values: `png`, `jpeg`, `svg`, `drawio`, `visio`, `powerpoint`, `bpmn`, `pdf`
- `url` (string) – URL of the stored export.

```json
{
  "format": "png",
  "url": "string"
}
```

### 400 – The request is missing required parameters, validation failed, or the format does not support the diagram's type (`visio`, `bpmn`)

### 402 – The format needs a paid plan (`drawio`, `visio`, `powerpoint`, `pdf`)

### 403 – Unauthorized

### 404 – The file or diagram was not found, or the diagram has no renderable elements

### 500 – Eraser was unable to generate a result

### 503 – Service temporarily unavailable. This may be the result of too many requests.

============================================================
# PAGE: Eraser DSL → Diagram
SOURCE_URL: https://docs.eraser.io/reference/generate-diagram-from-eraser-dsl
ORIGINAL_FILE: reference\generate-diagram-from-eraser-dsl.md
============================================================

# Eraser DSL → Diagram

`POST https://app.eraser.io/api/render/elements`

This endpoint **creates a diagram** from user-provided Eraser DSL (diagram-as-code).

> Note: This endpoint does not use AI, it simply generates a diagram from the Eraser DSL (diagram-as-code) provided by the user. To learn more about the Eraser DSL, see [our docs](https://docs.eraser.io/diagram-as-code). If you are looking for the AI diagram endpoint, [see here](https://docs.eraser.io/reference/generate-diagram-from-prompt) .

The diagram code must be placed in the `code` field of each element, with all line breaks and special characters properly escaped. The simplest way to prepare your Eraser DSL code is to open your browser's JavaScript console and run `JSON.stringify(`YOUR-ERASER-DSL`).replaceAll('\\n', '\n')`, then use the escaped output in your request.

```bash
curl --location 'https://app.eraser.io/api/render/elements' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "theme": "dark",
    "background": true,
    "elements": [
        {
            "type": "diagram",
            "diagramType": "sequence-diagram",
            "code": "Client [icon: monitor, color: gray]\nServer [icon: server, color: blue]\nService [icon: tool, color: green]\n\nClient > Server: Data request\nactivate Server\nServer <> Service: Service request\n\nloop [label: until success, color: green] {\n  Service > Service: Check availability\n}\n\nServer - Service: Data processing\nServer --> Client: Data response\ndeactivate Server"
        }
    ]
}'
```

To render a freeform diagram, set `diagramType` to `freeform-diagram` and pass a `freeformElements` array instead of `code`:

```bash
curl --location 'https://app.eraser.io/api/render/elements' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "theme": "dark",
    "elements": [
        {
            "type": "diagram",
            "diagramType": "freeform-diagram",
            "freeformElements": [
                { "id": "a", "tag": "Shape", "x": 0, "y": 0, "texts": [{ "text": "User Service" }] },
                { "id": "b", "tag": "Shape", "x": 300, "y": 0, "texts": [{ "text": "Payment Service" }] },
                { "id": "r1", "tag": "Relationship", "from": "a", "to": "b", "label": "calls" }
            ]
        }
    ]
}'
```

An example response is:

```json
{
    "imageUrl": "https://IMAGE-SITE-URL/IMAGE-NAME.png",
    "createEraserFileUrl": "https://ERASER-URL-TO-OPEN-DIAGRAM-IN-EDITOR"
}
```

## Request body

- `elements` (object[], required) – Eraser canvas element objects
  - `type` (string, required) – Select element type. Use 'diagram' to generate a diagram
  - `diagramType` (string, required) – Select one of the supported diagram types. DSL types (sequence-diagram, entity-relationship-diagram, cloud-architecture-diagram, flowchart-diagram, bpmn-diagram) require the 'code' field. 'freeform-diagram' is element-based and requires 'freeformElements' instead of 'code'.
    Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`, `freeform-diagram`
  - `code` (string) – Valid Eraser DSL code that describes the diagram. Required for all DSL diagram types; omit for 'freeform-diagram'.
  - `freeformElements` (object[]) – Freeform diagram elements, used instead of 'code' when diagramType is 'freeform-diagram'. Required for freeform diagrams. Coordinates are diagram-local (top-left origin).
    - `id` (string, required) – Unique element identifier. Relationships reference elements by this id.
    - `tag` (string, required) – The kind of freeform element.
      Allowed values: `Shape`, `Icon`, `DatabaseTable`, `Textbox`, `Group`, `Lane`, `Pool`, `Border`, `Legend`, `Relationship`, `DatabaseRelationship`
    - `x` (number) – X position in diagram-local coordinates. Not used by relationship tags.
    - `y` (number) – Y position in diagram-local coordinates. Not used by relationship tags.
    - `width` (number) – Optional width.
    - `height` (number) – Optional height.
    - `from` (string) – Relationship tags only: id of the source element.
    - `to` (string) – Relationship tags only: id of the target element.
- `teamId` (string) – The team to act on and bill. Required with an organization API token; team tokens can omit it.
- `background` (boolean) – Select transparent (false) or solid (true) background. Defaults to false.
- `theme` (string) – Select "light" or "dark" theme. Defaults to "light".
  Allowed values: `light`, `dark`
- `imageQuality` (integer) – Image quality/resolution multiplier. Use 1 (low), 2 (medium), or 3 (high). Defaults to 2.
  Allowed values: `1`, `2`, `3`
- `scale` (integer) – Deprecated. Use imageQuality instead.
  Allowed values: `1`, `2`, `3`
- `returnImageAsFile` (boolean) – When true, returns the image as a file stream instead of a URL.
- `returnFile` (boolean) – Deprecated. Use returnImageAsFile instead.
- `urlSettings` (object) – Controls the link returned in `imageUrl`. By default it is an expiring link (1 hour, unless your team or organization sets another default).
  - `access` (string, required) – "public" returns a permanent link. "token" returns a link that expires after `ttl`. Teams and organizations can turn off public links.
    Allowed values: `public`, `token`
  - `ttl` (integer | string) – Only with `access: "token"`. Seconds (e.g. 3600) or a duration such as "6h", "5d" or "2w", up to 365d.
- `fileOptions` (object) – Options for creating an Eraser file immediately with granular link access settings, rather than returning a URL for manual creation.
  - `create` (boolean) – When true, creates an Eraser file immediately instead of returning a URL to create one later.
  - `linkAccess` (string) – Link access setting for the created Eraser file. Only applies when `create` is true. See https://docs.eraser.io/sharing-a-file for more information. Note: "sso-readable" and "sso-editable" only work for teams that have SSO enabled. Using them without SSO configured may cause errors or unexpected access behavior.
    Allowed values: `no-link-access`, `anyone-with-link-can-edit`, `publicly-viewable`, `publicly-editable`, `sso-readable`, `sso-editable`
- `title` (string) – Title for the created Eraser file. Only applies when `fileOptions.create` is true. If not provided, title is derived from the diagram code.

## Responses

### 200 – The result of the diagram generation

- `imageUrl` (string) – URL of the generated diagram as a PNG image. Expires after 1 hour by default; see `urlSettings`.
- `createEraserFileUrl` (string) – URL to create an Eraser file to edit the generated diagram. Not returned when `fileOptions.create` is `true`.
- `fileUrl` (string) – URL to the created Eraser file. Only returned when `fileOptions.create` is `true`.

```json
{
  "imageUrl": "string",
  "createEraserFileUrl": "string",
  "fileUrl": "string"
}
```

### 400 – The request is missing the 'elements' parameter or validation failed

### 403 – Unauthorized

### 500 – Eraser was unable to generate a result

### 503 – Service temporarily unavailable. This may be the result of too many requests.

============================================================
# PAGE: Prompt → Diagram (AI)
SOURCE_URL: https://docs.eraser.io/reference/generate-diagram-from-prompt
ORIGINAL_FILE: reference\generate-diagram-from-prompt.md
============================================================

# Prompt → Diagram (AI)

`POST https://app.eraser.io/api/render/prompt`

This endpoint **generates a new AI diagram or edits an existing one** from user-provided input, with support for file attachments and additional context.

To write into a file that already exists, set `fileOptions.targetFileId`. Add `fileOptions.targetDiagramId` to edit one of that file's diagrams in place rather than adding new ones. Both require a token with the `file:write` scope, and neither can be combined with `fileOptions.create`. The response returns `fileUrl` and the saved `diagrams[]`, each carrying the `id` you need to edit or export it later.

Writing into a file does not render an image unless you ask for one with `includeImage: true`. To get an image of a diagram that is already stored, use [`POST /api/export/diagram`](/reference/export-diagram).

## Example requests

An example cURL request for **generating a new diagram**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "theme": "dark",
    "diagramType": "cloud-architecture-diagram",
    "text": "Azure Front Door routes to a web UI (App Service/Static Web Apps); requests go through API Management to Cognitive Search (indexing Blob Storage/DevOps Repos) and Azure OpenAI for answers; Functions handle transforms, Redis caches; responses return via API Management; monitored with Azure Monitor + Application Insights."
}'
```

An example cURL request for **editing an existing diagram**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "priorRequestId": "6ZoBxeDf94ix9IB7Fx8G",
    "text": "Add a CDN layer in front of the Azure Front Door"
}'
```

An example cURL request with **a file attachment**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "text": "Generate a diagram based on this screenshot",
    "attachments": [
        {
            "filename": "screenshot.png",
            "mimeType": "image/png",
            "content": "$BASE64-ENCODED-CONTENT-HERE"
        }
    ]
}'
```

Here's an example cURL request using **a git repository**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "text": "Generate an architecture diagram based on Terraform files in /wordpress-fargate/.",
  "diagramType": "cloud-architecture-diagram",
  "gitContexts": [
    {
      "orgName": "acme-corp",
      "repoName": "terraform-iac"
    }
  ]
}'
```

An example cURL request using **a preset library** (`contextId` can be found on the [AI Presets page](https://app.eraser.io/dashboard/ai-preset); [docs](/ai-presets)):

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "text": "Create a mobile application architecture diagram utilizing the Payment Processing Module and Authentication Module from the ACME Corp Architecture Library.",
    "diagramType": "cloud-architecture-diagram",
    "contextId": "$CONTEXT-ID"
}'
```

An example cURL requesting an editable Eraser file with **granular link access options**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "diagramType": "cloud-architecture-diagram",
  "fileOptions": {
    "create": true,
    "linkAccess": "publicly-editable"  
  },
  "text": "3-tier web application architecture using Azure."
}'
```

An example cURL request for **generating into an existing file**:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "text": "Add a Redis cache between the API and the database.",
  "diagramType": "cloud-architecture-diagram",
  "fileOptions": {
    "targetFileId": "abc123"
  }
}'
```

An example cURL request for **editing a diagram in that file in place**, asking for an image of the result:

```bash
curl --location 'https://app.eraser.io/api/render/prompt' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "text": "Put a CDN in front of the load balancer.",
  "includeImage": true,
  "fileOptions": {
    "targetFileId": "abc123",
    "targetDiagramId": "def456"
  }
}'
```

## Example responses

An example **response** is:

```json
{
  "requestId": "generated-request-id",
  "imageUrl": "https://IMAGE-SITE-URL/IMAGE-NAME.png",
  "createEraserFileUrl": "https://ERASER-URL-TO-OPEN-DIAGRAM-IN-EDITOR",
  "diagrams": [
    {
      "diagramType": "cloud-architecture-diagram",
      "code": "// EXAMPLE DIAGRAM \n A > B \n B > C"
    }
  ]
}
```

An example response when  **`fileOptions.create`** is set to `true`

```json
{
  "requestId": "generated-request-id",
  "imageUrl": "https://IMAGE-SITE-URL/IMAGE-NAME.png",
  "fileUrl": "https://ERASER-URL-TO-OPEN-DIAGRAM-IN-EDITOR",
  "diagrams": [
    {
      "diagramType": "cloud-architecture-diagram",
      "code": "// EXAMPLE DIAGRAM \n A > B \n B > C"
    }
  ]
}
```

An example response when **`fileOptions.targetFileId`** is set. No `imageUrl`, because `includeImage` defaults to `false` on this path:

```json
{
  "requestId": "generated-request-id",
  "fileUrl": "https://app.eraser.io/workspace/abc123",
  "diagrams": [
    {
      "id": "def456",
      "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
      "diagramType": "cloud-architecture-diagram",
      "code": "// EXAMPLE DIAGRAM \n A > B \n B > C",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  ]
}
```

An example response when **`fileOptions.targetDiagramId`** is set. `changed` reports whether the edit altered the diagram:

```json
{
  "requestId": "generated-request-id",
  "fileUrl": "https://app.eraser.io/workspace/abc123",
  "changed": true,
  "imageUrl": "https://IMAGE-SITE-URL/IMAGE-NAME.png",
  "diagrams": [
    {
      "id": "def456",
      "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
      "diagramType": "cloud-architecture-diagram",
      "code": "// EDITED DIAGRAM \n A > CDN \n CDN > B \n B > C",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  ]
}
```

## Request body

- `text` (string, required) – The prompt. The input code or natural language which describes a diagram.
- `teamId` (string) – The team to act on and bill. Required with an organization API token; team tokens can omit it.
- `diagramType` (string) – Select desired diagram type. Will automatically detect diagram type when unspecified. Note: "freeform-diagram" is element-based – it cannot be edited via inlineCodeEdit (use priorRequestId instead), and its responses do not include a "code" field.
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`, `freeform-diagram`
- `mode` (string) – Model tier. "premium" (default) uses a higher-quality model; "standard" uses a faster, lower-cost model. Defaults to "premium".
  Allowed values: `standard`, `premium`
- `priorRequestId` (string) – ID of a previous request to edit. When provided, the API will edit the diagram from that request.
- `attachments` (object[]) – File attachments for context: PNG, JPEG, PDF, Word, Excel, PowerPoint, CSV, Markdown, Visio, draw.io, and code or config (JSON, YAML, Terraform/HCL, Bicep, Terraform state). Not .tfvars.
  - `filename` (string, required) – Name of the file
  - `mimeType` (string, required) – MIME type of the file (e.g. image/png, application/pdf). Files are also matched by the extension in filename, so any value works for formats without one, such as .tf and .bicep.
  - `content` (string, required) – Base64-encoded file content (max 10MB)
- `presetId` (string | null) – ID of the AI preset to apply. Omit it to use the team's default preset; pass null for none. Find it in the URL of the AI preset page (https://app.eraser.io/dashboard/ai-preset).
- `contextId` (string) – Deprecated alias of presetId. Don't pass both.
- `templateId` (string) – Optional. Forces a specific template; otherwise the template the prompt names is used. Must be a published template in the preset, or the request returns 400.
- `inlineCodeEdit` (object) – Edit flow without a prior AI request: pass existing canvas diagram code and type directly. Mutually exclusive with priorRequestId for the edit source.
  - `code` (string, required) – The existing Eraser DSL code of the diagram to edit
  - `diagramType` (string, required) – Diagram type of the existing code
    Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `git` (object) – Deprecated. Use gitContexts instead.
  - `repoName` (string) – Name of the repository
  - `orgName` (string) – Name of the organization or owner
  - `publicRepoUrl` (string) – Full URL of a public GitHub repository (e.g., https://github.com/org/repo)
- `gitContexts` (object[]) – Git repository contexts for diagram generation. Supports one or more repositories. Use publicRepoUrl for public repos, or repoName and orgName for private repos connected to your team.
- `returnImageAsFile` (boolean) – When true, returns the image as a file stream instead of a URL.
- `returnFile` (boolean) – Deprecated. Use returnImageAsFile instead.
- `urlSettings` (object) – Controls the link returned in `imageUrl`. By default it is an expiring link (1 hour, unless your team or organization sets another default).
  - `access` (string, required) – "public" returns a permanent link. "token" returns a link that expires after `ttl`. Teams and organizations can turn off public links.
    Allowed values: `public`, `token`
  - `ttl` (integer | string) – Only with `access: "token"`. Seconds (e.g. 3600) or a duration such as "6h", "5d" or "2w", up to 365d.
- `includeImage` (boolean) – Whether to render an image of the result. Defaults to true, except when generating into an existing file (`fileOptions.targetFileId`), where it defaults to false. When false, no image is rendered or stored and `imageUrl` is absent; `background`, `theme`, and `imageQuality` are ignored, and `returnImageAsFile` cannot be used.
- `fileOptions` (object) – Where the generated diagrams go. Use `create` to make a new Eraser file, or `targetFileId` to write into one that already exists. The two are mutually exclusive, and `targetFileId` requires a token with the `file:write` scope.
  - `create` (boolean) – When true, creates an Eraser file immediately instead of returning a URL to create one later.
  - `targetFileId` (string) – ID of an existing file to generate into. The diagrams are saved to that file and returned in `diagrams[]` with their IDs. Cannot be combined with `create` or `returnImageAsFile`.
  - `targetDiagramId` (string) – ID of a diagram within `targetFileId` to edit in place, instead of adding new diagrams to the file. Requires `targetFileId`.
  - `linkAccess` (string) – Link access setting for the created Eraser file. Only applies when `create` is true. See https://docs.eraser.io/sharing-a-file for more information. Note: "sso-readable" and "sso-editable" only work for teams that have SSO enabled. Using them without SSO configured may cause errors or unexpected access behavior.
    Allowed values: `no-link-access`, `anyone-with-link-can-edit`, `publicly-viewable`, `publicly-editable`, `sso-readable`, `sso-editable`
- `background` (boolean) – Select transparent (false) or solid (true) background. Defaults to false.
- `theme` (string) – Select "light" or "dark" theme. Defaults to "light".
  Allowed values: `light`, `dark`
- `imageQuality` (integer) – Image quality/resolution multiplier. Use 1 (low), 2 (medium), or 3 (high). Defaults to 2.
  Allowed values: `1`, `2`, `3`
- `scale` (integer) – Deprecated. Use imageQuality instead.
  Allowed values: `1`, `2`, `3`

## Responses

### 200 – The result of the diagram generation

- `requestId` (string) – ID of the diagram generation request
- `imageUrl` (string) – URL of the generated diagram as an image. Only returned when an image was rendered – see `includeImage`. Expires after 1 hour by default; see `urlSettings`.
- `imageError` (string) – Why the image could not be rendered. Only returned when an image was requested and rendering it failed. When generating into a file, the diagrams are still saved and returned.
- `createEraserFileUrl` (string) – URL to create an Eraser file to edit the generated diagram. Not returned when `fileOptions.create` or `fileOptions.targetFileId` is set.
- `fileUrl` (string) – URL to the Eraser file holding the diagrams. Returned when `fileOptions.create` or `fileOptions.targetFileId` is set.
- `diagrams` (object[]) – The generated diagrams. When writing into a file (`fileOptions.targetFileId`), these are the diagrams as saved, and each carries its ID.
  - `id` (string) – ID of the saved diagram. Only returned when `fileOptions.targetFileId` is set. Pass it to `POST /api/export/diagram` or back as `fileOptions.targetDiagramId` to edit it.
  - `diagramUrl` (string) – URL to view the diagram in the Eraser canvas. Only returned when `fileOptions.targetFileId` is set.
  - `diagramType` (string) – Type of the generated diagram. For "freeform-diagram", the "code" field is omitted.
    Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`, `freeform-diagram`
  - `code` (string) – The generated Eraser DSL code for the diagram
  - `diagramTitle` (string) – Title the model gave the diagram, when it produced one.
  - `updatedAt` (string) – ISO 8601 timestamp of when the diagram was last updated. Only returned when `fileOptions.targetFileId` is set.
- `changed` (boolean) – Whether the edit altered the diagram. Only returned when `fileOptions.targetDiagramId` is set; false when the model declined the edit or produced identical output.
- `relevantFilePaths` (string[]) – File paths from the Git repository context used to generate the diagram. Only returned when gitContexts is provided. Format: orgName/repoName:filePath
- `warning` (string) – Present when part of the result could not be saved – for example a model output holding more than one freeform diagram, of which only the first is persisted.
- `preset` (object) – The AI preset applied, if any.
  - `id` (string)
  - `name` (string)
- `template` (object) – The preset template applied, if any.
  - `fileId` (string)
  - `title` (string)
  - `selectedBy` (string) – "explicit" when templateId was passed; "auto" when picked from the prompt.
    Allowed values: `auto`, `explicit`

```json
{
  "requestId": "string",
  "imageUrl": "string",
  "imageError": "string",
  "createEraserFileUrl": "string",
  "fileUrl": "string",
  "diagrams": [
    {
      "id": "string",
      "diagramUrl": "string",
      "diagramType": "sequence-diagram",
      "code": "string",
      "diagramTitle": "string",
      "updatedAt": "2026-01-01T00:00:00Z"
    }
  ],
  "changed": true,
  "relevantFilePaths": "string",
  "warning": "string",
  "preset": {
    "id": "string",
    "name": "string"
  },
  "template": {
    "fileId": "string",
    "title": "string",
    "selectedBy": "auto"
  }
}
```

### 400 – The request is missing required parameters or validation failed

### 403 – Unauthorized

### 404 – Prior request or context not found

### 500 – Eraser was unable to generate a result

### 503 – Service temporarily unavailable. This may be the result of too many requests.

============================================================
# PAGE: Query Audit Logs
SOURCE_URL: https://docs.eraser.io/reference/get-audit-logs
ORIGINAL_FILE: reference\get-audit-logs.md
============================================================

# Query Audit Logs

`GET https://app.eraser.io/api/audit-logs`

> **Note** – This API endpoint is only available to Enterprise Plan customers.

This endpoint is designed for SIEM integration with platforms like Azure Sentinel, Splunk, Elastic SIEM, and other security monitoring tools.

Returns events in ECS (Elastic Common Schema) format by default, with optional Splunk CIM format support.

Authentication requires a tenant-level audit API key (different from team API tokens). Contact support to obtain your audit API key.

An example cURL request is:

```bash
  curl --location 'https://app.eraser.io/api/audit-logs?limit=100'  
  --header 'Authorization: Bearer $YOUR-KEY-HERE'
```

An example response is:

```json
{
    "events": [
      {
        "id": "a3f9c2e1d8b4",
        "@timestamp": "2026-01-15T14:32:18.000Z",
        "event": {
          "id": "a3f9c2e1d8b4",
          "category": ["authentication"],
          "action": "auth.login",
          "outcome": "success"
        },
        "user": {
          "id": "7k2m9n4p8q1r"
        },
        "eraser": {
          "teamId": "x5y8z3a7b2c6",
          "organizationId": "d9e4f1g6h3j8"
        }
      },
      {
        "id": "b7e2d5f9a1c3",
        "@timestamp": "2026-01-15T14:28:45.000Z",
        "event": {
          "id": "b7e2d5f9a1c3",
          "category": ["file"],
          "action": "data.file.created",
          "outcome": "success"
        },
        "user": {
          "id": "m8n2p5q9r3s7"
        },
        "eraser": {
          "teamId": "x5y8z3a7b2c6",
          "workspaceId": "t4u7v1w6x9y2",
          "organizationId": "d9e4f1g6h3j8",
          "metadata": {
            "fileName": "Architecture Diagram"
          }
        }
      }
    ],
    "nextCursor": "eyJ0aW1lc3RhbXAiOiIyMDI2LTAxLTE1VDE0OjI4OjQ1LjAwMFoiLCJpZCI6ImI3ZTJkNWY5YTFjMyJ9",
    "hasMore": true,
    "serverTime": "2026-01-15T14:35:22.000Z"
}
```

## Query parameters

- `startTime` (string) – Start of the time range (inclusive). Must be an RFC3339/ISO 8601 timestamp.
  Example: `2025-01-01T00:00:00Z`
- `endTime` (string) – End of the time range (exclusive). Must be an RFC3339/ISO 8601 timestamp.
  Example: `2025-01-15T00:00:00Z`
- `cursor` (string) – Opaque cursor string for pagination. Use the `nextCursor` value from
  a previous response to fetch the next page of results.
- `limit` (integer) – Maximum number of events to return per request.
  Defaults to 100. Maximum allowed value is 1000.
- `eventType` (string) – Filter events by action type.
  Allowed values: `auth.login`, `auth.logout`, `iam.user.created`, `iam.user.deleted`, `iam.user.invited`, `iam.role.granted`, `iam.role.revoked`, `admin.api_key.created`, `admin.api_key.deleted`, `admin.settings.changed`, `admin.integration.connected`, `admin.integration.disconnected`, `admin.team.created`, `admin.team.deleted`, `data.file.created`, `data.file.archived`, `data.file.deleted`, `data.file.exported`, `data.file.invite_sent`, `data.file.visited`, `data.file.settings.changed`
- `userId` (string) – Filter events by the ID of the user who performed the action.
- `format` (string) – Output format for audit events.
  - `ecs` (default): Elastic Common Schema format, compatible with Azure Sentinel, Elastic SIEM
  - `splunk`: Splunk Common Information Model format
  Allowed values: `ecs`, `splunk`

## Responses

### 200 – Audit events retrieved successfully

- `events` (object[], required) – Array of audit events in the requested format
  - `id` (string, required) – Unique identifier for the audit event
  - `@timestamp` (string, required) – ISO 8601 timestamp when the event occurred
  - `event` (object, required)
    - `id` (string, required) – Event identifier (same as top-level id)
    - `category` (string[], required) – ECS event category
      Allowed values: `authentication`, `iam`, `configuration`, `file`
    - `action` (string, required) – The specific action that occurred
      Allowed values: `auth.login`, `auth.logout`, `iam.user.created`, `iam.user.deleted`, `iam.user.invited`, `iam.role.granted`, `iam.role.revoked`, `admin.api_key.created`, `admin.api_key.deleted`, `admin.settings.changed`, `admin.integration.connected`, `admin.integration.disconnected`, `admin.team.created`, `admin.team.deleted`, `data.file.created`, `data.file.archived`, `data.file.deleted`, `data.file.exported`, `data.file.invite_sent`, `data.file.visited`, `data.file.settings.changed`
    - `outcome` (string, required) – Whether the action succeeded or failed
      Allowed values: `success`, `failure`
  - `organization` (object) – Organization/tenant information (for multi-tenant deployments)
    - `id` (string) – Organization identifier
  - `user` (object) – The user who performed the action
    - `id` (string) – User identifier
  - `user.target` (object) – Target user for IAM events (e.g., user being invited or having role changed)
    - `id` (string) – Target user identifier
  - `url` (object) – URL information for the request
    - `path` (string) – URL path of the request
  - `eraser` (object) – Eraser-specific event context
    - `teamId` (string) – Team identifier
    - `workspaceId` (string) – Workspace/file identifier
    - `organizationId` (string) – Organization identifier
    - `metadata` (object) – Additional event-specific metadata
- `nextCursor` (string) – Opaque cursor for fetching the next page.
  Pass this value as the `cursor` parameter in subsequent requests.
  Null when there are no more results.
- `hasMore` (boolean, required) – Whether there are more events available beyond this page
- `serverTime` (string, required) – Server timestamp when the response was generated (ISO 8601)

```json
{
  "events": [
    {
      "id": "abc123xyz",
      "@timestamp": "2025-01-14T12:00:00Z",
      "event": {
        "id": "abc123xyz",
        "category": [
          "authentication"
        ],
        "action": "auth.login",
        "outcome": "success"
      },
      "organization": {
        "id": "string"
      },
      "user": {
        "id": "user_12345"
      },
      "user.target": {
        "id": "user_99999"
      },
      "url": {
        "path": "/api/auth/sign-in"
      },
      "eraser": {
        "teamId": "team_67890",
        "workspaceId": "workspace_11111",
        "organizationId": "string",
        "metadata": {
          "method": "sso",
          "changedFields": [
            "name",
            "defaultWorkspaceAccess"
          ]
        }
      }
    }
  ],
  "nextCursor": "eyJ0aW1lc3RhbXAiOiIyMDI1LTAxLTE0VDEyOjAwOjAwWiIsImlkIjoiYWJjMTIzIn0=",
  "hasMore": true,
  "serverTime": "2025-01-15T10:30:00Z"
}
```

### 400 – Invalid request parameters

- `error` (string) – Human-readable error message
- `code` (string) – Machine-readable error code

```json
{
  "error": "string",
  "code": "string"
}
```

### 401 – Invalid or missing audit API key

- `error` (string) – Human-readable error message
- `code` (string) – Machine-readable error code

```json
{
  "error": "string",
  "code": "string"
}
```

### 500 – Internal server error

- `error` (string) – Human-readable error message
- `code` (string) – Machine-readable error code

```json
{
  "error": "string",
  "code": "string"
}
```

### 503 – Audit logging not configured for this deployment

- `error` (string) – Human-readable error message
- `code` (string) – Machine-readable error code

```json
{
  "error": "string",
  "code": "string"
}
```

============================================================
# PAGE: Get a diagram
SOURCE_URL: https://docs.eraser.io/reference/get-diagram
ORIGINAL_FILE: reference\get-diagram.md
============================================================

# Get a diagram

`GET https://app.eraser.io/api/files/{fileId}/diagrams/{diagramId}`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files/abc123/diagrams/diag1' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "id": "diag1",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=diag1&layout=canvas",
  "diagramType": "sequence-diagram",
  "code": "A > B: Hello",
  "updatedAt": "2025-07-15T09:30:00.000Z"
}
```

## Path parameters

- `fileId` (string, required) – ID of the file containing the diagram
- `diagramId` (string, required) – ID of the diagram to retrieve

## Responses

### 200 – The diagram

- `id` (string, required) – Unique identifier for the diagram
- `diagramUrl` (string, required) – URL to view the diagram in the Eraser canvas
- `diagramType` (string, required) – Type of the diagram
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `code` (string, required) – Eraser DSL code for the diagram
- `updatedAt` (string, required) – ISO 8601 timestamp of when the diagram was last updated

```json
{
  "id": "string",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
  "diagramType": "sequence-diagram",
  "code": "string",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

### 400 – Invalid file ID or diagram ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – File or diagram not found

### 500 – Internal server error

============================================================
# PAGE: Get a file
SOURCE_URL: https://docs.eraser.io/reference/get-file
ORIGINAL_FILE: reference\get-file.md
============================================================

# Get a file

`GET https://app.eraser.io/api/files/{fileId}`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files/abc123' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "id": "abc123",
  "fileUrl": "https://app.eraser.io/workspace/abc123",
  "title": "My File",
  "author": "user-id-1",
  "folderId": null,
  "createdAt": "2025-07-01T12:00:00.000Z",
  "updatedAt": "2025-07-15T09:30:00.000Z",
  "linkAccess": "no-link-access",
  "content": {
    "elements": [
      {
        "id": "elem1",
        "type": "diagram",
        "diagramType": "sequence-diagram",
        "code": "A > B: Hello",
        "x": 0,
        "y": 0,
        "width": 400,
        "height": 300
      }
    ],
    "document": "# Hello\n\nThis is a test."
  }
}
```

## Path parameters

- `fileId` (string, required) – ID of the file to retrieve

## Responses

### 200 – The file with its content

### 400 – Invalid file ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized


### 500 – Internal server error

============================================================
# PAGE: Get a folder
SOURCE_URL: https://docs.eraser.io/reference/get-folder
ORIGINAL_FILE: reference\get-folder.md
============================================================

# Get a folder

`GET https://app.eraser.io/api/folders/{folderId}`

## Example request

```bash
curl --location 'https://app.eraser.io/api/folders/xK9mPq2vR' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "id": "xK9mPq2vR",
  "name": "Design Docs",
  "order": 0,
  "teamId": "tN4wLm8jY",
  "createdBy": "uB7cHd3sW",
  "createdAt": "2025-07-01T12:00:00.000Z",
  "updatedAt": "2025-07-15T09:30:00.000Z",
  "parentFolderId": null
}
```

## Path parameters

- `folderId` (string, required)

## Responses

### 200 – The folder

- `id` (string, required) – Unique identifier
- `name` (string, required) – Folder name
- `order` (integer, required) – Sort order among siblings
- `teamId` (string, required) – Team ID
- `createdBy` (string, required) – Creator's user ID
- `createdAt` (string, required) – Creation timestamp
- `updatedAt` (string, required) – Last updated timestamp
- `parentFolderId` (string | null, required) – Parent folder ID, or null if root-level

```json
{
  "id": "string",
  "name": "string",
  "order": 0,
  "teamId": "string",
  "createdBy": "string",
  "createdAt": "2026-01-01T00:00:00Z",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

### 400 – Invalid folder ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – Folder not found

### 500 – Internal server error

============================================================
# PAGE: Get team usage metrics
SOURCE_URL: https://docs.eraser.io/reference/get-usage-metrics
ORIGINAL_FILE: reference\get-usage-metrics.md
============================================================

# Get team usage metrics

`GET https://app.eraser.io/api/reports/usage`

This endpoint retrieves team usage metrics including aggregate statistics and individual member activity for a specified date range.

> This endpoint is only available to customer on the Enterprise Plan.

  An example cURL request is:

```bash
  curl --location 'https://app.eraser.io/api/reports/usage?rangeDays=30'  
  --header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

`rangeDays`specifies the range of the report and defaults to 30 days.

`endDate` specifies the ending date of the date range in `YYYY-MM-DD` format and defaults to the current date.

> Note that you don't need to explicitly specify a team on your request since your API token is specific to a team. Organization API tokens can pass `teamId`.

An example response is:

```json
  {  
    "range": {  
      "start": "2025-07-01",  
      "end": "2025-07-31"  
    },  
    "aggregate": {  
      "teamName": "Enterprise architecture",  
      "totalMembers": 60,  
      "activeMembers": 50,  
      "inactiveMembers": 10,  
      "totalFiles": 100,  
      "totalFilesCreated": 34,  
      "totalFilesViewed": 43,  
      "totalFileViews": 1234,  
      "totalAiCreditsUsed": 789  
    },  
    "members": [  
      {  
        "email": "alice@example.com",  
        "displayName": "Alice Walker",  
        "filesCreated": 5,  
        "filesViewed": 7,  
        "fileViews": 12,  
        "aiCreditsUsed": 100,  
        "lastActive": "2025-07-30T15:45:00Z",  
        "accountCreated": "2024-03-12T10:20:00Z"  
      },  
      {  
        "email": "bob@example.com",  
        "displayName": "Bob Doe",  
        "filesCreated": 0,  
        "filesViewed": 7,  
        "fileViews": 12,  
        "aiCreditsUsed": 0,  
        "lastActive": "2025-07-10T09:12:00Z",  
        "accountCreated": "2025-06-02T08:05:00Z"  
      }  
    ]  
  }
```

## Query parameters

- `rangeDays` (integer) – Number of days to include in the report
- `endDate` (string) – End date for the report range (YYYY-MM-DD format)
- `teamId` (string) – The team to report on. With an organization API token, omit it for a report across every team in the organization, with a per-team breakdown.

## Responses

### 200 – Successfully retrieved usage metrics

- `range` (object, required) – Date range for the usage report
  - `start` (string, required) – Start date of the reporting period
  - `end` (string, required) – End date of the reporting period
- `aggregate` (object, required) – Aggregated team-level usage metrics
  - `teamName` (string, required) – Name of the team
  - `totalMembers` (integer, required) – Total number of team members (doest not include guests)
  - `activeMembers` (integer, required) – Number of members with activity (at least 1 fiew view) in the period
  - `inactiveMembers` (integer, required) – Number of members without activity (no file views) in the period
  - `totalFiles` (integer, required) – Total number of files owned by the team
  - `totalFilesCreated` (integer, required) – Number of files created during the period
  - `totalFilesViewed` (integer, required) – Number of unique files viewed during the period
  - `totalFileViews` (integer, required) – Total number of file view events during the period
  - `totalAiCreditsUsed` (integer, required) – Total AI credits consumed during the period
- `members` (object[], required) – Individual member usage metrics
  - `email` (string, required) – Member's email address
  - `displayName` (string, required) – Member's display name
  - `filesCreated` (integer, required) – Number of files created by this member
  - `filesViewed` (integer, required) – Number of unique files viewed by this member
  - `fileViews` (integer, required) – Total file view events by this member
  - `aiCreditsUsed` (integer, required) – AI credits consumed by this member
  - `lastActive` (string | null, required) – Last time the user logged a file view event. Only covers the report range (rangeDays, 30 days by default), and is null for a member with no activity in that range.
  - `accountCreated` (string | null, required) – When the member's Eraser account was created, not when they joined the team or organization. null if the date is unknown.

```json
{
  "range": {
    "start": "2025-07-01",
    "end": "2025-07-31"
  },
  "aggregate": {
    "teamName": "Enterprise architecture",
    "totalMembers": 60,
    "activeMembers": 50,
    "inactiveMembers": 10,
    "totalFiles": 100,
    "totalFilesCreated": 34,
    "totalFilesViewed": 43,
    "totalFileViews": 1234,
    "totalAiCreditsUsed": 789
  },
  "members": [
    {
      "email": "alice@example.com",
      "displayName": "Alice Walker",
      "filesCreated": 5,
      "filesViewed": 7,
      "fileViews": 12,
      "aiCreditsUsed": 100,
      "lastActive": "2025-07-30T15:45:00Z",
      "accountCreated": "2024-03-12T10:20:00Z"
    }
  ]
}
```

### 400 – Invalid request parameters

- `error` (string) – Error message describing the validation issue

```json
{
  "error": "string"
}
```

### 401 – Missing or invalid bearer token

- `error` (string) – Authentication error message

```json
{
  "error": "string"
}
```

### 403 – Unauthorized - token is valid but lacks permission

- `error` (string) – Authorization error message

```json
{
  "error": "string"
}
```

### 500 – Internal server error

- `error` (string) – Error message describing the server issue

```json
{
  "error": "string"
}
```

### 503 – Service temporarily unavailable

- `error` (string) – Service availability error message

```json
{
  "error": "string"
}
```

============================================================
# PAGE: Overview
SOURCE_URL: https://docs.eraser.io/reference/getting-started
ORIGINAL_FILE: reference\getting-started.md
============================================================

# Overview

Eraser's API allows you to create diagrams like these by making an API request to Eraser.

### Endpoints

* [`/api/render/prompt`](https://docs.eraser.io/reference/generate-diagram-from-prompt): Generate AI diagram from user prompt
* [`/api/render/elements`](https://docs.eraser.io/reference/generate-diagram-from-eraser-dsl): Create diagram from Eraser DSL (non-AI)

### Where to get started

* [Getting an API token](https://docs.eraser.io/reference/api-token)

### Use cases

* Build a Slackbot that will respond to user's prompt with a diagram
* Build a CI action that will generate a diagram based on a newly opened PR
* Anything you can imagine!

<Figure src="/assets/c1f0bff-image.png" alt="" width="600px" />

============================================================
# PAGE: List diagrams in a file
SOURCE_URL: https://docs.eraser.io/reference/list-diagrams
ORIGINAL_FILE: reference\list-diagrams.md
============================================================

# List diagrams in a file

`GET https://app.eraser.io/api/files/{fileId}/diagrams`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files/abc123/diagrams' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
[
  {
    "id": "diag1",
    "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=diag1&layout=canvas",
    "diagramType": "sequence-diagram",
    "code": "A > B: Hello",
    "updatedAt": "2025-07-15T09:30:00.000Z"
  }
]
```

## Path parameters

- `fileId` (string, required) – ID of the file containing the diagrams

## Responses

### 200 – Array of diagrams in the file

- `id` (string, required) – Unique identifier for the diagram
- `diagramUrl` (string, required) – URL to view the diagram in the Eraser canvas
- `diagramType` (string, required) – Type of the diagram
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `code` (string, required) – Eraser DSL code for the diagram
- `updatedAt` (string, required) – ISO 8601 timestamp of when the diagram was last updated

```json
[
  {
    "id": "string",
    "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
    "diagramType": "sequence-diagram",
    "code": "string",
    "updatedAt": "2026-01-01T00:00:00Z"
  }
]
```

### 400 – Invalid file ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized


### 500 – Internal server error

============================================================
# PAGE: List files
SOURCE_URL: https://docs.eraser.io/reference/list-files
ORIGINAL_FILE: reference\list-files.md
============================================================

# List files

`GET https://app.eraser.io/api/files`

## Example request

```bash
curl --location 'https://app.eraser.io/api/files?limit=2&sort=-updatedAt' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
{
  "files": [
    {
      "id": "abc123",
      "fileUrl": "https://app.eraser.io/workspace/abc123",
      "title": "System Architecture",
      "author": "user-id-1",
      "folderId": null,
      "createdAt": "2025-07-01T12:00:00.000Z",
      "updatedAt": "2025-07-15T09:30:00.000Z",
      "linkAccess": "no-link-access"
    }
  ],
  "nextCursor": "abc123"
}
```

## Query parameters

- `teamId` (string) – The team to act on. Required with an organization API token; team tokens can omit it.
- `limit` (integer) – Maximum number of files to return (1-500). Defaults to 100.
- `cursor` (string) – Cursor for pagination. Use `nextCursor` from a previous response.
- `folderId` (string) – Filter files by folder ID
- `sort` (string) – Sort field with optional `-` prefix for descending order. Defaults to `-updatedAt`.
  Allowed values: `createdAt`, `-createdAt`, `updatedAt`, `-updatedAt`
- `author` (string) – Filter by author (user ID or email address)

## Responses

### 200 – A paginated list of files

- `files` (object[], required) – Array of files in the current page
  - `id` (string, required) – Unique identifier for the file
  - `fileUrl` (string, required) – URL to view the file in Eraser
  - `title` (string, required) – Title of the file
  - `author` (string, required) – User ID of the file author
  - `folderId` (string | null, required) – ID of the folder containing the file, or null if not in a folder
  - `createdAt` (string, required) – ISO 8601 timestamp of when the file was created
  - `updatedAt` (string, required) – ISO 8601 timestamp of when the file was last updated
  - `linkAccess` (string, required) – Current link access setting for the file
    Allowed values: `no-link-access`, `anyone-with-link-can-edit`, `publicly-viewable`, `publicly-editable`, `sso-readable`, `sso-editable`
- `nextCursor` (string | null, required) – Cursor for the next page of results, or null if there are no more results

```json
{
  "files": [
    {
      "id": "string",
      "fileUrl": "https://app.eraser.io/workspace/abc123",
      "title": "System Architecture",
      "author": "string",
      "createdAt": "2026-01-01T00:00:00Z",
      "updatedAt": "2026-01-01T00:00:00Z",
      "linkAccess": "no-link-access"
    }
  ]
}
```

### 400 – Invalid request parameters (e.g., invalid sort field, non-numeric limit, invalid cursor)

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 500 – Internal server error

============================================================
# PAGE: List folders
SOURCE_URL: https://docs.eraser.io/reference/list-folders
ORIGINAL_FILE: reference\list-folders.md
============================================================

# List folders

`GET https://app.eraser.io/api/folders`

## Example request

```bash
curl --location 'https://app.eraser.io/api/folders' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

An example request filtering by **parent folder**:

```bash
curl --location 'https://app.eraser.io/api/folders?parentFolderId=xK9mPq2vR' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

An example request with **recursive** to include all descendants:

```bash
curl --location 'https://app.eraser.io/api/folders?recursive=true' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

## Example response

```json
[
  {
    "id": "xK9mPq2vR",
    "name": "Design Docs",
    "order": 0,
    "teamId": "tN4wLm8jY",
    "createdBy": "uB7cHd3sW",
    "createdAt": "2025-07-01T12:00:00.000Z",
    "updatedAt": "2025-07-15T09:30:00.000Z",
    "parentFolderId": null
  }
]
```

## Query parameters

- `teamId` (string) – The team to act on. Required with an organization API token; team tokens can omit it.
- `parentFolderId` (string) – Parent folder to list children of. Defaults to null (root folders).
- `recursive` (string) – Include all descendant folders. Defaults to false.
  Allowed values: `true`, `false`

## Responses

### 200 – Array of folders sorted by createdAt descending

- `id` (string, required) – Unique identifier
- `name` (string, required) – Folder name
- `order` (integer, required) – Sort order among siblings
- `teamId` (string, required) – Team ID
- `createdBy` (string, required) – Creator's user ID
- `createdAt` (string, required) – Creation timestamp
- `updatedAt` (string, required) – Last updated timestamp
- `parentFolderId` (string | null, required) – Parent folder ID, or null if root-level

```json
[
  {
    "id": "string",
    "name": "string",
    "order": 0,
    "teamId": "string",
    "createdBy": "string",
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-01T00:00:00Z"
  }
]
```

### 400 – Invalid request parameters

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 500 – Internal server error

============================================================
# PAGE: List teams
SOURCE_URL: https://docs.eraser.io/reference/list-teams
ORIGINAL_FILE: reference\list-teams.md
============================================================

# List teams

`GET https://app.eraser.io/api/teams`

Lists the teams this API token can act on. A team token returns its single team with `organization` set to null. An [organization API token](/reference/api-token#organization-api-tokens) returns every team in the organization; pass a returned id as `teamId` on other endpoints. No scope is required.

## Responses

### 200 – The token's organization (if any) and the teams it can act on

- `organization` (object | null, required) – Null for team tokens; set for organization API tokens.
  - `id` (string) – Organization id
  - `name` (string) – Organization name
- `teams` (object[], required) – Teams this token can act on, sorted by name.
  - `id` (string, required) – Team id – the value to pass as teamId.
  - `name` (string, required) – Team name
  - `createdAt` (string, required) – ISO 8601 timestamp of when the team was created
- `nextCursor` (null, required) – Always null today; reserved so pagination can be added without a breaking change.

```json
{
  "organization": {
    "id": "string",
    "name": "string"
  },
  "teams": [
    {
      "id": "string",
      "name": "string",
      "createdAt": "2026-01-01T00:00:00Z"
    }
  ]
}
```

### 401 – Missing or invalid API token

### 403 – API token is disabled

## Example request

```bash
curl -X GET 'https://app.eraser.io/api/teams' \
  -H 'Authorization: Bearer $ERASER_API_TOKEN'
```

============================================================
# PAGE: Retrieve AI request
SOURCE_URL: https://docs.eraser.io/reference/retrieve-ai-request
ORIGINAL_FILE: reference\retrieve-ai-request.md
============================================================

# Retrieve AI request

`GET https://app.eraser.io/api/ai-requests/{requestId}`

This endpoint retrieves the details and results of a previously executed AI request, such as a diagram generation or diagram edit, using its unique request ID.

An example cURL request is:

```bash
curl --location 'https://app.eraser.io/api/ai-requests/$REQUEST-ID' \
  --header 'Authorization: Bearer $YOUR-TOKEN-HERE'
```

`requestId` is the unique identifier of the AI request. This value is returned when you create an AI request using the diagram generation or edit endpoints.

Note that you do not need to explicitly specify a team in the request, since your API token is scoped to a specific team.

An example response is:

```
{
  "id": "abc123def456",
  "inputs": [
    {
      "type": "text",
      "text": "Create a sequence diagram for a user authentication flow with 2FA"
    }
  ],
  "outputs": [
    {
      "type": "diagram",
      "diagramType": "sequence-diagram",
      "diagramTitle": "User Authentication with 2FA",
      "code": "User -> Login Page: Navigate\nLogin Page -> Auth Server: Submit credentials\nAuth Server -> User: Request 2FA code\nUser -> Auth Server: Submit 2FA\nAuth Server -> User: Return JWT token",
      "imageUrl": "https://IMAGE-URL"
    }
  ]
}
```

The response includes the original inputs provided to the AI request, along with any generated outputs such as diagram code, metadata, and rendered image URLs.

## Path parameters

- `requestId` (string, required) – ID of the AI request to retrieve. You can find this in the response of the /api/redner/prompts endpoint.

## Query parameters

- `returnFile` (string) – When true, returns the PNG image file directly instead of JSON response
  Allowed values: `true`, `false`

## Responses

### 200 – The AI request details or PNG image file

- `id` (string) – ID of the AI request
- `inputs` (object[]) – Array of inputs used for the AI request
- `outputs` (object[]) – Array of generated diagram outputs
  - `type` (string)
    Allowed values: `diagram`
  - `diagramType` (string) – Type of the generated diagram
    Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
  - `code` (string) – The generated Eraser DSL code for the diagram
  - `diagramTitle` (string) – Title of the generated diagram
  - `imageUrl` (string) – URL of the generated diagram as a PNG image
- `mode` (string) – AI mode used for generation
  Allowed values: `standard`, `premium`

```json
{
  "id": "string",
  "inputs": [
    null
  ],
  "outputs": [
    {
      "type": "diagram",
      "diagramType": "sequence-diagram",
      "code": "string",
      "diagramTitle": "string",
      "imageUrl": "string"
    }
  ],
  "mode": "standard"
}
```

### 400 – The request is missing required parameters

### 403 – Insufficient permissions to access this AI request

### 404 – AI request not found or PNG file not available

### 500 – Server error

============================================================
# PAGE: Update a diagram
SOURCE_URL: https://docs.eraser.io/reference/update-diagram
ORIGINAL_FILE: reference\update-diagram.md
============================================================

# Update a diagram

`PUT https://app.eraser.io/api/files/{fileId}/diagrams/{diagramId}`

## Example request

```bash
curl --location --request PUT 'https://app.eraser.io/api/files/abc123/diagrams/diag1' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "code": "A > C: Updated"
}'
```

## Example response

```json
{
  "id": "diag1",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=diag1&layout=canvas",
  "diagramType": "sequence-diagram",
  "code": "A > C: Updated",
  "updatedAt": "2025-07-15T10:00:00.000Z"
}
```

## Path parameters

- `fileId` (string, required) – ID of the file containing the diagram
- `diagramId` (string, required) – ID of the diagram to update

## Request body

- `code` (string, required) – New Eraser DSL code for the diagram

## Responses

### 200 – The updated diagram

- `id` (string, required) – Unique identifier for the diagram
- `diagramUrl` (string, required) – URL to view the diagram in the Eraser canvas
- `diagramType` (string, required) – Type of the diagram
  Allowed values: `sequence-diagram`, `entity-relationship-diagram`, `cloud-architecture-diagram`, `flowchart-diagram`, `bpmn-diagram`
- `code` (string, required) – Eraser DSL code for the diagram
- `updatedAt` (string, required) – ISO 8601 timestamp of when the diagram was last updated

```json
{
  "id": "string",
  "diagramUrl": "https://app.eraser.io/workspace/abc123?diagram=def456&layout=canvas",
  "diagramType": "sequence-diagram",
  "code": "string",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

### 400 – Invalid file ID, diagram ID, or missing code field

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – File or diagram not found

### 500 – Internal server error

============================================================
# PAGE: Update a file
SOURCE_URL: https://docs.eraser.io/reference/update-file
ORIGINAL_FILE: reference\update-file.md
============================================================

# Update a file

`PUT https://app.eraser.io/api/files/{fileId}`

## Example request

```bash
curl --location --request PUT 'https://app.eraser.io/api/files/abc123' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
    "title": "Updated Title",
    "document": "# Updated Content"
}'
```

## Example response

```json
{
  "id": "abc123",
  "fileUrl": "https://app.eraser.io/workspace/abc123",
  "title": "Updated Title",
  "author": "user-id-1",
  "folderId": null,
  "createdAt": "2025-07-01T12:00:00.000Z",
  "updatedAt": "2025-07-15T10:00:00.000Z",
  "linkAccess": "no-link-access",
  "content": {
    "elements": [],
    "document": "# Updated Content"
  }
}
```

## Path parameters

- `fileId` (string, required) – ID of the file to update

## Request body

- `title` (string) – New title for the file
- `folderId` (string) – ID of the folder to move the file to
- `document` (string) – New markdown content for the file's document. Replaces existing document content. Supports diagram code blocks (e.g., ```sequence-diagram) which are converted to embedded diagrams.

## Responses

### 200 – The updated file with its content

### 400 – Invalid file ID

### 401 – Missing or invalid bearer token

### 403 – Unauthorized


### 500 – Internal server error

============================================================
# PAGE: Update a folder
SOURCE_URL: https://docs.eraser.io/reference/update-folder
ORIGINAL_FILE: reference\update-folder.md
============================================================

# Update a folder

`PUT https://app.eraser.io/api/folders/{folderId}`

## Example request

```bash
curl --location --request PUT 'https://app.eraser.io/api/folders/xK9mPq2vR' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer $YOUR-TOKEN-HERE' \
--data '{
  "name": "Updated Name"
}'
```

## Example response

```json
{
  "success": true
}
```

## Path parameters

- `folderId` (string, required)

## Request body

- `name` (string) – New folder name
- `parentFolderId` (string | null) – New parent folder ID, or null for root

## Responses

### 200 – Update successful

- `success` (boolean, required)

```json
{
  "success": true
}
```

### 400 – Invalid folder ID or request body

### 401 – Missing or invalid bearer token

### 403 – Unauthorized

### 404 – Folder not found

### 500 – Internal server error