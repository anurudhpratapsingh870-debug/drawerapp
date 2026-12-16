============================================================
# PAGE: Architecture diagram examples
SOURCE_URL: https://docs.eraser.io/architecture-diagram-examples
ORIGINAL_FILE: architecture-diagram-examples.md
============================================================

# Architecture diagram examples

Here are some examples of diagrams you can create.

## AWS Diagram

Open in [Eraser](https://app.tryeraser.com/workspace/P0SBnRRbaaY5jriC08ht) to duplicate.

```eraser
// Define groups and nodes
API gateway [icon: aws-api-gateway]
Lambda [icon: aws-lambda]
S3 [icon: aws-simple-storage-service]
VPC Subnet {
  Main Server {
    Server [icon: aws-ec2]
    Data [icon: aws-rds]
  }
  Queue [icon: aws-auto-scaling]
  Compute Nodes {
    Worker1 [icon: aws-ec2]
    Worker2 [icon: aws-ec2]
    Worker3 [icon: aws-ec2]
  }
}
Analytics [icon: aws-redshift]

// Define connections
API gateway > Lambda > Server > Data
Server > Queue
Queue > Worker1, Worker2, Worker3
S3 < Data
Compute Nodes > Analytics
```

![Cloud architecture diagram rendered from the code above, with groups “VPC Subnet”, “Main Server” and “Compute Nodes”, 10 nodes API gateway, Lambda, S3, Server, Data and 5 more and 5 connections between them.](/assets/4d5014b-image.png)

## Google Cloud Diagram

Open in [Eraser](https://app.tryeraser.com/workspace/82E9bu515vWXdKFcB0pT) to duplicate.

```eraser
// Define groups and nodes
Stream [icon: kafka, color: grey]
Ingest {
  Pub/Sub [icon: gcp-pubsub]
  Logging [icon: gcp-cloud-logging]
}
Pipelines {
  Dataflow [icon: gcp-dataflow]
}
Storage [icon: gcp-cloud-storage] {
  Datastore [icon: gcp-datastore]
  Bigtable [icon: gcp-bigtable]
}
Analytics {
  BigQuery [icon: gcp-bigquery]
}
Application [icon: gcp-app-engine] {
  App Engine [icon: gcp-app-engine]
  Container Engine [icon: gcp-container-registry]
  Compute Engine [icon: gcp-compute-engine]
}

// Define connections
Stream > Ingest
Logging > Analytics > Application
Pub/Sub > Pipelines > Storage > Application
```

![Cloud architecture diagram rendered from the code above, with groups “Ingest”, “Pipelines”, “Storage”, “Analytics” and “Application”, 10 nodes Stream, Pub/Sub, Logging, Dataflow, Datastore and 5 more and 3 connections between them.](/assets/8ef3828-image.png)

## Azure Diagram

Open in [Eraser](https://app.tryeraser.com/workspace/Al7GSL3BsaNLZCYxAKhr) to duplicate.

```eraser
// Define groups and nodes
AD tenant [icon: azure-active-directory]
Load Balancers [icon: azure-load-balancers]
Virtual Network [icon: azure-virtual-networks] {
  Web Tier [icon: azure-network-security-groups] {
    vm1 [icon: azure-virtual-machine]
    vm2 [icon: azure-virtual-machine]
    vm3 [icon: azure-virtual-machine]
  }
  Business Tier [icon: azure-network-security-groups] {
    lb2 [icon: azure-load-balancers]
    vm4 [icon: azure-virtual-machine]
    vm5 [icon: azure-virtual-machine]
    vm6 [icon: azure-virtual-machine]
  }
}

// Define connections
AD tenant > Load Balancers
Load Balancers > vm1, vm2, vm3
vm1, vm2, vm3 > lb2 > vm4, vm5, vm6
```

![Cloud architecture diagram rendered from the code above, with groups “Virtual Network”, “Web Tier” and “Business Tier”, 9 nodes AD tenant, Load Balancers, vm1, vm2, vm3 and 4 more and 3 connections between them.](/assets/d94a1a9-image.png)

## Kubernetes Diagram

Open in [Eraser](https://app.tryeraser.com/workspace/xwaopphPFpvg9muNUSh1) to duplicate.

```eraser
// Define groups and nodes
Cloud Provider API [icon: settings]
AWS [icon: aws]
GCP [icon: google-cloud]
Azure [icon: azure]
Control Plane [icon: k8s-control-plane]{
  api [icon: k8s-api]
  sched [icon: k8s-sched]
  ccm [icon: k8s-c-c-m]
  cm [icon: k8s-c-m]
  etcd [icon: k8s-etcd]
}
Node1 [icon: k8s-node] {
  kubelet1 [icon: k8s-kubelet]
  kproxy1 [icon: k8s-k-proxy]
}
Node2 [icon: k8s-node] {
  kubelet2 [icon: k8s-kubelet]
  kproxy2 [icon: k8s-k-proxy]
}
Node3 [icon: k8s-node] {
  kubelet3 [icon: k8s-kubelet]
  kproxy3 [icon: k8s-k-proxy]
}

// Define connections
ccm > Cloud Provider API
Cloud Provider API > AWS, Azure, GCP
api > ccm, sched, etcd, cm
kubelet1, kproxy1, kubelet2, kproxy2, kubelet3, kproxy3 > api
```

![Cloud architecture diagram rendered from the code above, with groups “Control Plane”, “Node1”, “Node2” and “Node3”, 15 nodes Cloud Provider API, AWS, GCP, Azure, api and 10 more and 4 connections between them.](/assets/b34ab28-image.png)

## Data ETL Pipeline

Open in [Eraser](https://app.tryeraser.com/workspace/NWCL9U9MTsXsuSaxUqmC) to duplicate.

```eraser
// Define groups and nodes
Input data sources {
  Oracle [icon: oracle]
  Twitter [icon: twitter]
  Facebook [icon: facebook]
}
ETL pipeline [color: silver]{
  User survey data [icon: kafka]
  Data load [icon: aws-s3]
  Data transformation [icon: databricks]
  Data store [icon: snowflake]
}
Data destinations {
  Notification [icon: slack]
  Experimentation [icon: tensorflow]
  BI dashboard [icon: tableau]
}

// Define connections
Oracle, Twitter, Facebook > User survey data
User survey data > Data load > Data transformation > Data store
Data store > Notification, Experimentation, BI dashboard
```

![Cloud architecture diagram rendered from the code above, with groups “Input data sources”, “ETL pipeline” and “Data destinations”, 10 nodes Oracle, Twitter, Facebook, User survey data, Data load and 5 more and 3 connections between them.](/assets/391f7cc-image.png)

<br />

============================================================
# PAGE: Architecture diagram syntax
SOURCE_URL: https://docs.eraser.io/architecture-diagram-syntax
ORIGINAL_FILE: architecture-diagram-syntax.md
============================================================

# Architecture diagram syntax

## Nodes

A node is the most basic building block in a cloud architecture diagram.

Node definitions consist of a name followed by an optional set of properties. For example, `compute` is the name of below node and it has an `icon` property which is set to `aws-ec2`.

```eraser
compute [icon: aws-ec2]
```

<Figure src="/assets/2211d42-image.png" alt="Cloud architecture diagram rendered from the code above, with the node compute." width="75px" />

Node names are required to be unique.

Nodes support the [properties](#properties) below, such as `icon` and `color`.

## Groups

A group is a container that can encapsulate nodes and groups.

Group definitions consist of a name followed by `{ }`. For example, `Main Server` is the name of the below group and it contains `Server` and `Data` nodes.

```eraser
  Main Server {
    Server [icon: aws-ec2]
    Data [icon: aws-rds]
  }
```

<Figure src="/assets/e4e565d-image.png" alt="Cloud architecture diagram rendered from the code above, with a group “Main Server” and 2 nodes Server and Data." width="250px" />

Group names are required to be unique.

Groups can be nested. In the below example, `VPC Subnet` group contains the `Main Server` group.

```eraser
VPC Subnet {
  Main Server {
    Server [icon: aws-ec2]
    Data [icon: aws-rds]
  }
}
```

<Figure src="/assets/71f3972-image.png" alt="Cloud architecture diagram rendered from the code above, with groups “VPC Subnet” and “Main Server” and 2 nodes Server and Data." width="250px" />

Groups support the same properties as nodes.

## Properties

Properties are key-value pairs enclosed in `[ ]` brackets that can be appended to definitions of nodes and groups. Properties are optional.

It is possible to set multiple properties like shown below:

```eraser
  Main Server [icon: aws-ec2, color: blue] {
    Server [icon: aws-ec2]
    Data [icon: aws-rds]
  }
```

<Figure src="/assets/757ac9f-image.png" alt="Cloud architecture diagram rendered from the code above, with a group “Main Server” and 2 nodes Server and Data." width="250px" />

Here are the properties that are allowed:

| Property    | Description               | Value                                                                                                                                                                                                                                            | Default value         |
| :---------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| `icon`      | Attached icons            | Icon names (e.g. `aws-ec2`). See [Icons](/icons) page for full list.                                                                                                                                                                          |                       |
| `color`     | Stroke and fill color     | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                                                                                                                                                                                                                            |                       |
| `label`     | Text label                | Any string. Enclose in double quotes (e.g. `"Server: primary"`) if it contains a comma, colon, semicolon, quote, bracket or brace. Allows multiple nodes and groups to have the same `label`.                                                                                                    | Name of node or group |
| `link`      | Internal or external link | A fully fledged URL in double quotes (e.g. `"https://my-internal-docs.io/api-docs"`). Supports the full gamut of external links and Eraser-specific links: diagrams, headers, and files in Eraser. |                       |
| `colorMode` | Fill color lightness      | `pastel`, `bold`, `outline`                                                                                                                                                                                                                      | `pastel`              |
| `styleMode` | Embellishments            | `shadow`, `plain`, `watercolor`                                                                                                                                                                                                                  | `shadow`              |
| `typeface`  | Text typeface             | `rough`, `clean`, `mono`                                                                                                                                                                                                                         | `rough`               |
| `textSize`  | Text size                 | `small`, `medium`, `large`                                                                                                                                                                                                                       | `small`               |
| `wrap`      | Label wrapping            | `on`, `off`. With `off`, labels break only at `\n`. | `on` |

Here are the lists of icon names:

* [AWS Icons](/icons#aws-icons)
* [Google Cloud Icons](/icons#google-cloud-icons)
* [Azure Icons](/icons#azure-icons)
* [Tech Logos](/icons#tech-logos)
* [General Icons](/icons#general-icons)

The `label` property is useful if you want the node's (or group's) label and name to be distinct. By default, the `label` is set as the node name. But because node names are required to be distinct, you will need to use the `label` property if you have two nodes with the exact same label.

```eraser
// Names need to be distinct, but labels can overlap
Server_A [label: server]
Server_B [label: server]
```


## Connections

Connections represent relationships between nodes and groups. They can be created between nodes, between groups, and between nodes and groups.

Here is an example of a connection between two nodes:

```eraser
Compute > Storage
```

<Figure src="/assets/439a719-image.png" alt="Cloud architecture diagram rendered from the code above, with nodes Compute and Storage and 1 connection between them." width="250px" />

Here are the types of connectors:

| Connector | Syntax | Description |
| --- | --- | --- |
| ![](/assets/c0e10e5-left-to-right-arrow.svg) | `>` | Left-to-right arrow |
| ![](/assets/cdb95bd-right-to-left-arrow.svg) | `<` | Right-to-left arrow |
| ![](/assets/b68e2d9-bi-directional-arrow.svg) | `<>` | Bi-directional arrow |
| ![](/assets/d880fbb-line.svg) | `-` | Line |
| ![](/assets/bc3c932-dotted-line.svg) | `--` | Dashed line |
| ![](/assets/f45d160-dotted-arrow.svg) | `-->` | Dashed arrow |

`<--` and `<-->` are the dashed versions of `<` and `<>`.

The connector type sets the arrowheads and dashes, while the [`connectorStyle`](/styling#connectorstyle) property sets the line's path: elbow (default), straight or arc.

It is possible to add a label to a connection. Here is an example:

```eraser
Storage > Server: Cache Hit
```

<Figure src="/assets/d547532-Connection_labels.png" alt="Cloud architecture diagram rendered from the code above, with 1 connection." width="225px" />

It is possible to create one-to-many connections in a single statement. This is instead of creating separate one-to-one connections. Here is an example:

```eraser
Server > Worker1, Worker2, Worker3
```

<Figure src="/assets/cb51434-image.png" alt="Cloud architecture diagram rendered from the code above, with nodes Server, Worker1, Worker2 and Worker3 and 3 connections." width="200px" />

If a connection statement contains a name that has not been previously defined as a node or a group, a blank node with that name will be created.

Define a node, with its properties and inside its group, before the first connection that uses it. Defining it after that shows a duplicate-name error, and the node stays outside its group.

Here are the properties that are allowed on connections (lines):

| Property | Description | Example |
| :------- | :---------- | :------ |
| `color`  | Line color  | `Storage > Server: Cache Hit [color: green]`<br />`Storage > Server: [color: green]` |
| `wrap`   | Label wrapping: `on` or `off` | `Storage > Server: Cache hit from the read replica [wrap: off]` |
| `connectorStyle` | Line path: `elbow` (default), `straight` or `arc`. See [Styling](/styling#connectorstyle). | `Storage > Server: [connectorStyle: arc]` |

Connection properties go after the `:`. Without it, `Storage > Server [color: green]` colors the `Server` node instead of the line.


## Icons

Here's a [list of all the icons you can use with diagram-as-code](/icons).

## Escape string

Certain characters are not allowed in node and group names because they are reserved. However, you can still use these characters by wrapping the entire node or group name in quotes `" "`.

```eraser
User > "https://localhost:8080": GET
```

A name whose first word is a diagram keyword is read as that keyword instead: `title`, `direction`, `legend`, `colorMode`, `styleMode`, `typeface`, `textSize`, `layout`, `wrap` and `connectorStyle`, in any case. Wrap such names in quotes too:

```eraser
"Layout Service" > Database
```

## Comments

Text after `//` is a comment and is ignored.

```eraser
// This line is a comment
```

## Title


```eraser
title Checkout service
```

## Direction

The direction of the cloud architecture diagram can be changed using the `direction` statement. Allowed directions are:

* `direction down`
* `direction up`
* `direction right` (default)
* `direction left`

The direction statement can be placed anywhere in the code like this:

```eraser
direction down
```

## Styling


| Property         | Values                          | Default value | Syntax example            |
| :--------------- | :------------------------------ | :------------ | :------------------------ |
| `colorMode`      | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`          |
| `styleMode`      | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow`        |
| `typeface`       | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`          |
| `wrap`           | `on`, `off`                     | `on`          | `wrap off`                |
| `textSize`       | `small`, `medium`, `large`      | `small`       | `textSize medium`         |
| `connectorStyle` | `elbow`, `straight`, `arc`      | `elbow`       | `connectorStyle straight` |

With `wrap off`, labels break only at `\n` instead of wrapping. It applies to everything defined after it; for a single node, group or connection, use the `wrap` property.

```eraser
wrap off
web-01 [icon: aws-ec2, label: "web-01\n10.0.12.34"]
```

With `connectorStyle straight` or `connectorStyle arc`, connections defined after it are drawn as straight or curved lines instead of elbows; for a single connection, use the `connectorStyle` property. A node connected to itself, a node connected to a group it sits in, and several connections between the same two nodes are always drawn as elbows.

## Legends


### Legend properties


Here is the list of positions:


### Legend item properties


| Property   | Description       | Value                                                         |
| :--------- | :---------------- | :------------------------------------------------------------ |
| label      | Text label        | Any string. Enclose in double quotes if it contains a comma, colon or bracket. |
| connection | Connection swatch | Connection types (e.g. `-->` or `<>`). See Connections above. |
| color      | Color swatch      | Color name (e.g. `blue`) or hex code (e.g. `#000000`)         |
| icon       | Icon swatch       | Icon names (e.g. `aws-ec2`). See Icons page for full list.    |
| shape      | Shape swatch      | Shape names (e.g. `diamond` or `oval`).                       |

============================================================
# PAGE: BPMN diagram examples
SOURCE_URL: https://docs.eraser.io/bpmn-examples
ORIGINAL_FILE: bpmn-examples.md
============================================================

# BPMN diagram examples

Here are some examples of BPMN diagrams you can create.

## Expense Submission and Approval Flow

```eraser
title Expense Submission and Approval Flow

User [color: lightblue] {
  Login [icon: log-in]
  Access confirmed [type: event, icon: check-circle]
  Start new expense report [icon: file-plus]
  Upload receipts [icon: upload]
  Reimbursed [type: event, icon: dollar-sign]
  User rejected [type: event, label: "Rejected", icon: x-circle]
}

System [color: orange] {
  OCR extract date & amount [icon: calendar]
  Check amount [type: gateway, icon: filter]
  "Auto-approve?" [type: gateway, icon: check]
  "Auto-approved" [type: event, icon: thumbs-up]
  Send to manager [icon: send]
  Process reimbursement [icon: credit-card]
}

Manager [color: green] {
  Review expense [icon: eye]
  Approve? [type: gateway, icon: check]
  Approved [type: event, icon: thumbs-up]
  Rejected [type: event, icon: x-circle]
}

// Connections within User pool
Login > Access confirmed
Access confirmed > Start new expense report
Start new expense report > Upload receipts

// User to System (dashed message flow)
Upload receipts -- OCR extract date & amount : Receipts

// System pool
OCR extract date & amount > Check amount
Check amount > "Auto-approve?" : Amount < $500
Check amount --> Rejected : Amount > $500

// Auto-approve gateway
"Auto-approve?" > "Auto-approved" : Amount < $50
"Auto-approve?" > Send to manager : $51–$500

// Auto-approved to reimbursement
"Auto-approved" > Process reimbursement

// Send to manager to Manager pool (dashed message flow)
Send to manager -- Review expense : Expense for approval

// Manager pool
Review expense > Approve?
Approve? > Approved : Yes
Approve? > Rejected : No

// Approved to System (dashed message flow)
Approved --> Process reimbursement : Approval

// Process reimbursement to User pool (dashed message flow)
Process reimbursement --> Reimbursed : Reimbursement
Upload receipts > Reimbursed

// Rejected to User pool (dashed message flow)
Rejected --> Reimbursed : Notify user
Upload receipts > User rejected
```

![BPMN diagram rendered from the code above, with groups “User”, “System” and “Manager”, 15 nodes title Expense Submission and Approval Flow, Login, Access confirmed, Start new expense report, Upload receipts and 10 more and 21 connections between them.](/assets/05e4d54b6fef62879d1f57e1c73b8e410a78769f67cda42a912b64cda68568e5-image.png)

<br />

## Product Returns Process

```eraser
title Product Returns Process

Customer [color: teal] {
  Return requested [type: event, icon: mail]
  Ship or drop off item [icon: truck]
  Return complete [type: event, icon: check-circle]
  "Notified: Return not accepted" [type: event, icon: alert-triangle]
}

Company [color: blue] {
  Customer Service {
    Check return eligibility [icon: check-square]
    Eligible? [type: gateway, icon: x]
    Send return instructions [icon: send]
    "Notify: Return not accepted" [icon: x-circle]
  }
  Warehouse {
    Receive & inspect item [icon: package]
    Item OK? [type: gateway, icon: x]
    Offer partial refund or return item [icon: slash]
    Approve return & update stock [icon: database]
  }
  Finance {
    "Issue refund/store credit/replacement" [icon: credit-card]
    "Notify customer: Return complete" [icon: mail]
  }
}

// Connections

Return requested > Check return eligibility
Check return eligibility > Eligible?
Eligible? > Send return instructions : Yes
Eligible? > "Notify: Return not accepted" : No
"Notify: Return not accepted" --> "Notified: Return not accepted"
Return requested > Ship or drop off item
Send return instructions > Ship or drop off item
Ship or drop off item --> Receive & inspect item
Receive & inspect item > Item OK?
Item OK? > Approve return & update stock : Yes
Item OK? > Offer partial refund or return item : No
Offer partial refund or return item --> "Issue refund/store credit/replacement"
Approve return & update stock --> "Issue refund/store credit/replacement"
"Issue refund/store credit/replacement" > "Notify customer: Return complete"
"Notify customer: Return complete" --> Return complete
Ship or drop off item > Return complete
Ship or drop off item > "Notified: Return not accepted"
```

<Figure src="/assets/9ce75501ccfd40ee88443791fbcb62298c684180c0e7b5c2a24bed0157dc6533-image.png" alt="BPMN diagram rendered from the code above, with groups “Customer”, “Company”, “Customer Service”, “Warehouse” and “Finance”, 15 nodes title Product Returns Process, Return requested, Ship or drop off item, Return complete, ”Notified and 10 more and 17 connections between them." width="550px" />

============================================================
# PAGE: BPMN diagram syntax
SOURCE_URL: https://docs.eraser.io/bpmn-syntax
ORIGINAL_FILE: bpmn-syntax.md
============================================================

# BPMN diagram syntax

## Flow objects

Flow objects are the most basic building blocks in a BPMN diagram.

Flow object definitions consist of a name followed by a set of properties including the `type` property which determines whether it is an **`activity`**, **`event`**, or **`gateway`**. If omitted, it defaults to `activity`.

```eraser
Place order[type: activity]
Shipped[type: event]
Approved?[type: gateway]
```

<Figure src="/assets/7f6280ca53166876ffd633e2eb46a005b5cf456d2666ed7afa427b1c4722ba32-image.png" alt="BPMN diagram rendered from the code above, with 3 nodes Place order, Shipped and Approved?." width="450px" />

Flow object names are required to be unique.

Flow objects support `type`, `icon`, `color`, and `label` properties. More on properties below.

## Pools and Lanes

A **pool** is the top-level container which usually maps to organizations or departments. A pool can contain flow objects as well as lanes.

A **lane** is a sub container inside a pool which usually maps to roles or sub-organizations.

Pool and lane definitions consist of a name followed by `{ }`. The outermost brackets are assumed to be pools and any inner nested brackets are assumed to be lanes. For example, `Online store` is the name of the pool, which contains a `Warehouse` lane, which in turn contains the `Place order`, `Shipped`, and `Approved?`  flow objects.

```eraser
Online store {
  Warehouse {
		Place order[type: activity]
		Shipped[type: event]
		Approved?[type: gateway]
	}
}
```

<Figure src="/assets/64787192e2bd854c76caf6e4a24ed07bd1a2abc9a80bd7b4ec4bfadaa279b3ae-image.png" alt="BPMN diagram rendered from the code above, with groups “Online store” and “Warehouse” and 3 nodes Place order, Shipped and Approved?." width="300px" />

Pools and lanes support `icon` and `label` properties. Pools also support `color`; lanes take their pool's color.

## Properties

Properties are key-value pairs enclosed in `[ ]` brackets that can be appended to definitions of flow objects, pools, and lanes. Properties are optional.

Here are the properties that are allowed:

| Property    | Description               | Value                                                                                                                                                                                                                                            | Default Value                   |
| :---------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ |
| `type`      | Flow object type          | `activity`, `event`, `gateway`                                                                                                                                                                                                                   | `activity`                      |
| `icon`      | Icon                      | Icon names (e.g. `user`). See [Icons](/icons) page for full list.                                                                                                                                                                             |                                 |
| `color`     | Stroke and fill color     | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                                                                                                                                                                                                                            |                                 |
| `label`     | Text label                | Any string. Enclose in double quotes (e.g. `"Acme, Inc."`) if it contains a comma, colon, semicolon, quote, bracket or brace. Allows multiple flow objects, pools, and lanes to have the same `label`.                                                                                             | Name of flow object, pool, lane |
| `link`      | Internal or external link | A fully fledged URL in double quotes (e.g. `"https://my-internal-docs.io/api-docs"`). Supports the full gamut of external links and Eraser-specific links: diagrams, headers, and files in Eraser. |                                 |
| `colorMode` | Fill color lightness      | `pastel`, `bold`, `outline`                                                                                                                                                                                                                      | `pastel`                        |
| `styleMode` | Embellishments            | `shadow`, `plain`, `watercolor`                                                                                                                                                                                                                  | `shadow`                        |
| `typeface`  | Text typeface             | `rough`, `clean`, `mono`                                                                                                                                                                                                                         | `rough`                         |
| `textSize`  | Text size                 | `small`, `medium`, `large`                                                                                                                                                                                                                       | `small`               |

Here are the lists of icon names:

* [General Icons](/icons#general-icons)
* [Tech Logos](/icons#tech-logos)
* [AWS Icons](/icons#aws-icons)
* [Google Cloud Icons](/icons#google-cloud-icons)
* [Azure Icons](/icons#azure-icons)

The `label` property is useful if you want multiple flow objects, pools, or lanes, to have the same label since names are required to be unique. By default, the `label` is set as the name.

```eraser
// Names need to be distinct, but labels can overlap
Employee_A [label: employee]
Employee_B [label: employee]
```


It is possible to set multiple properties by separating them using `,` like shown below:

```eraser
Place order [type: activity, icon: flag]
```

## Connections

Connections show how work progresses, messages travel, or data links between elements in the process.

Here is an example of a connection between two activities:

```eraser
Open website > Place order
```

<Figure src="/assets/212e70160b9ee4f98f36004d0b2a4ecaa04eb8f6a5e1b813f454c660b9ca47b3-image.png" alt="BPMN diagram rendered from the code above, with activities Open website and Place order and 1 connection between them." width="350px" />

Write connections after all pools and lanes, not inside their `{ }`. Connect flow objects: a connection to a pool or lane is ignored.

Here are the types of connectors:

| Connector | Syntax | Description |
| --- | --- | --- |
| ![](/assets/c0e10e5-left-to-right-arrow.svg) | `>` | Left-to-right arrow |
| ![](/assets/cdb95bd-right-to-left-arrow.svg) | `<` | Right-to-left arrow |
| ![](/assets/b68e2d9-bi-directional-arrow.svg) | `<>` | Bi-directional arrow |
| ![](/assets/d880fbb-line.svg) | `-` | Line |
| ![](/assets/bc3c932-dotted-line.svg) | `--` | Dashed line |
| ![](/assets/f45d160-dotted-arrow.svg) | `-->` | Dashed arrow |

`<--` and `<-->` are the dashed versions of `<` and `<>`.

### Connection label

It is possible to add a label to a connection. Here is an example:

```eraser
Open website > Place order: Browse
```

<Figure src="/assets/8dc9b6f638b06f8e37cdefa98514456cf4bd03a3935fe6b1f1fb3c60aae454df-image.png" alt="BPMN diagram rendered from the code above, with 1 connection." width="400px" />

### Connection properties

Here are the properties that are allowed on connections (lines):

| Property | Description | Example |
| :------- | :---------- | :------ |
| `color`  | Line color  | `Open website > Place order: Browse [color: blue]`<br />`Open website > Place order: [color: blue]` |

## Icons

Here's a [list of all the icons you can use with diagram-as-code](/icons).

## Escape string

Certain characters are not allowed in names because they are reserved. To use these characters, you can wrap the entire flow object, pool, or lane name in quotes `" "`.

```eraser
Customer {
	Open website [type: activity]
  "Place / cancel order" [type: activity]
}
```

A name whose first word is a diagram keyword is read as that keyword instead: `title`, `direction`, `legend`, `colorMode`, `styleMode`, `typeface`, `textSize`, `layout`, `wrap` and `connectorStyle`, in any case. Wrap such names in quotes too:

```eraser
"Layout review" [type: activity]
```

## Comments

Text after `//` is a comment and is ignored.

```eraser
// This line is a comment
```

## Title


```eraser
title Expense approval
```

## Direction

BPMN diagrams flow left to right (`direction right`, the default) or top to bottom with vertical swimlanes (`direction down`).

```eraser
direction down
```

## Styling


| Property    | Values                          | Default value | Syntax example     |
| :---------- | :------------------------------ | :------------ | :----------------- |
| `colorMode` | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`   |
| `styleMode` | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow` |
| `typeface`  | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`   |
| `textSize`  | `small`, `medium`, `large`      | `small`       | `textSize medium`  |
| `layout`    | `compact`, `sequential`         | `compact`     | `layout sequential` |

`layout compact` packs each lane's flow objects from the left. `layout sequential` lines flow objects up in columns across lanes, so each step sits one column after the step before it.

## Legends


### Legend properties


Here is the list of positions:


### Legend item properties


| Property   | Description       | Value                                                         |
| :--------- | :---------------- | :------------------------------------------------------------ |
| label      | Text label        | Any string. Enclose in double quotes if it contains a comma, colon or bracket. |
| connection | Connection swatch | Connection types (e.g. `-->` or `<>`). See Connections above. |
| color      | Color swatch      | Color name (e.g. `blue`) or hex code (e.g. `#000000`)         |
| icon       | Icon swatch       | Icon names (e.g. `aws-ec2`). See Icons page for full list.    |
| shape      | Shape swatch      | Shape names (e.g. `diamond` or `oval`).                       |

============================================================
# PAGE: BPMN Diagrams (Swimlane)
SOURCE_URL: https://docs.eraser.io/bpmn
ORIGINAL_FILE: bpmn.md
============================================================

# BPMN Diagrams (Swimlane)

Visualize your business processes represented as **pools**, **lanes**, and **flow objects** such as **activities**, **events**, and **gateways**. Diagrams are created using simple [syntax](/bpmn-syntax).

<Figure src="/assets/7b0141e21a71e66d206c92716aa69ce4d6278e8ea0acef54302d4ffd94325b9e-image.png" alt="A BPMN diagram of an expense reimbursement process, with User, System and Manager lanes connected by solid sequence flows and dashed message flows." width="650px" border />

============================================================
# PAGE: Architecture Diagrams
SOURCE_URL: https://docs.eraser.io/cloud-architecture-diagrams
ORIGINAL_FILE: cloud-architecture-diagrams.md
============================================================

# Architecture Diagrams

Visualize cloud infrastructure represented as **nodes**, **groups**, and **connections**. Diagrams are created using simple [syntax](/architecture-diagram-syntax).

![A cloud architecture diagram of an AWS VPC with a server, database, queue and worker nodes, next to the code that defines it.](/assets/e9dd0d6-Frame_22_1.png)

Open above diagram in [Eraser](http://app.tryeraser.com).

When AI creates an architecture diagram, it creates a [freeform diagram](/freeform-diagrams) unless your team's [diagram format](/freeform-diagrams#diagram-format) is Code (DSL).

See examples:

* [AWS Diagram](/architecture-diagram-examples#aws-diagram) 
* [Google Cloud diagram](/architecture-diagram-examples#google-cloud-diagram)
* [Azure diagram](/architecture-diagram-examples#azure-diagram)
* [Data ETL pipeline](/architecture-diagram-examples#data-etl-pipeline)

============================================================
# PAGE: Cloud diagrams
SOURCE_URL: https://docs.eraser.io/cloud-diagrams
ORIGINAL_FILE: cloud-diagrams.md
============================================================

# Cloud diagrams

Cloud diagrams are AI diagrams generated from a connected data source. Reference the data source's [model](/models) in AI chat, describe what you want, and Eraser draws it from what the last scan found – not from a description of what should be there.

## Before you start

Connect a data source in **Settings → Data Sources** – see [Data sources](/data-sources). Its first scan takes a minute or two and builds its model.

## Generating a cloud diagram

### 1. Open AI chat

A new chat opens on the screen below. Leave the prompt box empty for now – the reference menu only opens from an empty prompt.

<Figure src="/assets/cloud-diagrams-ai-chat.png" alt="The AI chat starting screen, with six diagram types to choose from and an empty prompt box" width="440px" border />

### 2. Add a model

Press `/` and choose **Models** under **Add Reference**, then pick a model. Each is named after its data source and covers everything it imports – to diagram one account or subscription, name it in your prompt. Press `/` again to add more, up to five.

<Figure src="/assets/models-ai-chat-menu.png" alt="The AI chat reference menu open at Models, listing four models" width="300px" border />

### 3. Describe what you want

Type your prompt and send it. Eraser reads the model and draws the diagram.

## What to ask for

Ask for the whole environment, or for one part of it. Naming what you are after gives the best results:

* "Create an architecture diagram of the `web-geo` subscription"
* "Draw the VPC that contains the `orders` service, with its subnets and load balancers"
* "Diagram the `checkout` workload – everything it talks to, and everything that talks to it"
* "Draw everything deployed in `us-east-1`"
* "Show the network topology: VNets, peerings, and private endpoints"
* "Diagram the data stores in this project and which services connect to them"
* "Show what has access to the production database"
* "Diagram the `Checkout` application service from the CMDB, and the servers it runs on"
* "Draw the Seattle HQ network: its switches, appliances, and how they are linked"

## How Eraser reads the model

A model holds the newest scan, not the live source, and nothing scans on a schedule. If something just changed, choose **Rescan** in **Settings → Data Sources** first – or, for a VMware CSV, upload a new export.

## Refining the result

Keep prompting to change the result – add a service, drop a region, group things differently. [AI presets](/ai-presets) and [custom styles](/custom-styles) apply to cloud diagrams the same way they do to any other AI diagram: add them from the same `/` menu.

You can also ask for a document instead of a diagram – an inventory of what is deployed, or a description of how a workload is wired up – with the same model attached.

## Troubleshooting

| What you see | What it means |
|---|---|
| No **Models** in the reference menu | Your team has no models yet. Connect a data source and wait for its first scan. |
| The model "…" has no records yet. Import its data, then try again. | Its first scan hasn't finished. Wait, or choose **Rescan**. |
| At most 5 models can be read at once. Remove some from the context, then try again. | Remove models until five or fewer are attached. |

============================================================
# PAGE: Codebase diagrams
SOURCE_URL: https://docs.eraser.io/codebase-diagrams
ORIGINAL_FILE: codebase-diagrams.md
============================================================

# Codebase diagrams

## What are Codebase Diagrams?

Codebase diagrams are **AI diagrams generated from a Git repository**. By providing a prompt, Eraser scans relevant files to create the requested diagram, helping teams quickly understand architecture, infrastructure, schemas, and application logic.

<Figure src="/assets/c6129997d955a02776eddbf17af8f4529d8b9b54b34e8163c0db3065c8e86edd-image.png" alt="" />

## Connect GitHub Repository

To generate codebase diagrams using **private repositories**, they must be connected to Eraser. The steps to do this are detailed in the [Connecting Git repositories](/connecting-git-repositories) documentation.

You can skip this step if you're looking to generate codebase diagrams from **public repositories**.

## Generating a Codebase Diagram

<Figure src="/assets/be74f36675adcfdf56c0edb66e560f01b0f4dd6ee84dee45a714544ad9656de5-image.png" alt="" />

Once your repository is connected, follow these steps to generate a codebase diagram:

1. Insert a blank AI diagram
2. Click on "Add repo or library"
3. Select either private repositories or public repositories.
4. Write a prompt
   1. Provide a clear description of what you want the diagram to represent.
   2. Including a specific folder or file path can yield better results.
5. Click "Generate diagram"

### Example Prompts

Here are some example prompts you can use to generate meaningful diagrams:

* "Draw a cloud architecture diagram using `.tf` files in the wordpress-fargate folder."
* "Draw a high-level flowchart of the new user signup process."
* "Draw a data model using the `schema.prisma` file."
* "Generate a sequence diagram for API calls in the `handlers/ folder`."
* "Generate a service architecture diagram for the `payment-processing` service."
* "Draw a Kubernetes deployment diagram using YAML files in the `k8s-configs/ folder`."
* "Visualize the interactions between microservices in the `orders` and `inventory` services."
* "Generate an event-driven architecture diagram for the `checkout` workflow."
* "Create an ERD (Entity-Relationship Diagram) based on SQL schema files in the `database/ schemas`."
* "Draw a serverless function architecture for the AWS Lambda functions in `lambda/`."

These prompts guide the AI to focus on specific parts of the repository, helping it generate accurate and useful diagrams for your development workflow.

### Eraserbot (CI Integration)

Eraserbot is a CI integration that keeps diagrams updated automatically within your CI/CD pipeline, ensuring they reflect the latest code changes. This helps teams maintain accurate documentation with minimal effort.

Learn more in the [Getting started with Eraserbot](/eraserbot) documentation.

============================================================
# PAGE: Custom icons
SOURCE_URL: https://docs.eraser.io/custom-icons
ORIGINAL_FILE: custom-icons.md
============================================================

# Custom icons

*Note: this feature is only available on paid plans.*

If you would like to use an icon that does not exist in Eraser's icon library in diagram-as-code, you can upload a custom icon.

## How to upload a custom icon

1. Open the [Custom Icons page](https://app.eraser.io/dashboard/all?settings=custom-icons) in Settings
2. Click on Upload SVG Icons and upload SVG files
3. Adjust the icon name as necessary.
   1. The icon name defined here will be used in diagram-as-code (e.g. `[icon: custom-icon-name]`)

<Figure src="/assets/fb2c6f6-image.png" alt="" border />

Only SVG files are currently allowed as custom icons. Also, custom icons are shared across the entire team.

## How to use a custom icon in diagram-as-code

You can use a custom icon in diagram-as-code just as you would a regular icon and refer to it by the icon name.

For example, if `nasa` was the name of a custom icon you uploaded, you could write:

```eraser
Space shuttle [icon: nasa]
```

<Figure src="/assets/c5d5487-image.png" alt="" border />

## How to use a custom icon in AI diagrams

You can simply mention a custom icon by name in an AI prompt and Eraser AI will use it.

For example, if `nasa` was the name of a custom icon you uploaded, you could write the following prompt:

```eraser
Create a sequence diagram for a rocket launch sequence in communication with NASA
```

## How to insert a custom icon in the insert menu

If you'd like to use a custom icon outside of diagram-as-code, you can certainly do so as well. 

1. Open insert menu `/`
2. Go to Icon > Custom Icons
3. Select the custom icon you want to insert

<Figure src="/assets/9075b86-image.png" alt="" width="250px" border />

============================================================
# PAGE: Custom styles
SOURCE_URL: https://docs.eraser.io/custom-styles
ORIGINAL_FILE: custom-styles.md
============================================================

# Custom styles

A **custom style** is a reusable bundle of visual guidelines that shapes how Eraser's AI styles the diagrams it generates for your team. Where an [AI preset](/ai-presets) governs _what_ the AI produces, a custom style governs _how it looks_. Apply one, and every diagram the AI generates comes out on-brand without anyone editing it by hand.

A style bundles three things:

- **Style brief** – plain-language guidance the AI follows (tone, color usage, shape conventions)
- **Color palette** – your on-brand colors, each mapped to where it appears
- **Style defaults** – the default look of shapes, connectors, and text

Custom styles apply most powerfully to **[freeform diagrams](/freeform-diagrams)**, where the style's defaults drive shapes, connectors, and layout. You can apply a style alongside an [AI preset](/ai-presets): the preset controls the content, the style controls the look.

## Creating a style

Open the **Styles** section of your team dashboard and choose **New style**. Give it a name and an optional description, then fill it out one of two ways.

![](/assets/cf0cad1685d410b3dcc0a0e7f0a64d5a2e63041a2893f72ed5bcac995dfc6740-image.png)

**Generate from example diagrams.** Drop in a few diagrams that already look the way you want, and the AI deduces the palette, typography, and shape defaults for you – created instantly and fully editable afterward.

- Accepted files: **PNG, JPG, VSDX, drawio, PDF, or PPTX**
- Up to **5 files**, **10 MB** each
- Analysis usually takes **1-3 minutes** – keep the page open while it runs

If the AI can't read a coherent style, it tells you why and lets you try different files or start blank. (Generating from a pasted Eraser link is coming soon.)

**Start blank.** Create an empty style and fill in the three parts yourself.

## The three parts of a style

### Style brief

Plain-language guidance the AI follows when styling a diagram.&#x20;

![](/assets/8373521562094debb4783ec81072b4959c4858094fa79694eea9afb5656400f6-image.png)

Keep it focused – a brief can be up to **300 words**, and a few unambiguous sentences steer the AI more reliably than a long list. For example:

- "Use blue for services, gray for infrastructure. Reserve red for anything security-related."
- "Prefer rounded rectangles. Use cylinders only for datastores."

Edit it in the **Brief** tab and choose **Save**.

### Color palette

The named colors the AI draws from.&#x20;

![](/assets/6edd1b8f47310434204e69cfcbf5844f9a3e19c0f4c920f25fffa49e82fdbe6f-image.png)

Each color has a name and three **role colors** for where it appears:

| Role              | Where it applies                   |
| ----------------- | ---------------------------------- |
| **Border / Icon** | Shape borders and icon color       |
| **Shape fill**    | The body fill of a shape           |
| **Group fill**    | The fill of a group, lane, or pool |

Adding a color seeds all three roles from one color you pick; each is then independently editable. Colors adapt automatically for dark mode. Manage them in the **Palette** tab – add, rename, adjust a swatch, or remove. Naming colors by meaning (_Service_, _Datastore_, _Security_) makes the brief's guidance easier to apply.

### Style defaults&#x20;

![](/assets/7778b3bdbf20d83f28ab16fe40f9e43440272c166c4a182922c102b886185ce0-image.png)

The default look of everything that isn't color, applied to **freeform diagrams** and organized by element:

| Section                | Examples                                                                          |
| ---------------------- | --------------------------------------------------------------------------------- |
| **Shape**              | Corners, border style/thickness, alignment, icon size, typeface, font size        |
| **Group, lane & pool** | Title width, border, alignment, font size, typeface                               |
| **Icon**               | Icon size, typeface, font size                                                    |
| **Textbox**            | Font size, alignment, typeface                                                    |
| **Divider**            | Line style, thickness, typeface, label size                                       |
| **Relationship**       | Connector style, line style/thickness, start/end arrowheads, typeface, label size |

Set values in the **Defaults** tab; anything you leave alone stays on Eraser's built-in default. A **live preview** shows how a sample diagram responds, and a **Reset** link restores any value.

## Setting a default style

Mark one style as the **team default** and it applies automatically to new AI sessions. Anyone can switch to a different style – or none – for a given diagram.


<Figure src="/assets/27514f5fc755c1934f689bd5d8fd228fd3d6a71789118ece82e43502cff4952c-image.png" alt="" border />


## Applying a style

Select a style from the **style dropdown** in the AI sidebar before you generate. Styles are independent of AI presets, so you can apply **both at once** – each appears as its own chip.


<Figure src="/assets/cd7bc6dfbb5085338c9e85ca24ffcf67c9ea590b9f8471ec61519a98867e6c88-image.png" alt="" width="350px" />


## Access & permissions

| Action                         | Who can do it   |
| ------------------------------ | --------------- |
| View and use styles            | Any team member |
| Create, edit, or delete styles | Team admins     |
| Set the default style          | Team admins     |

<br />

============================================================
# PAGE: What is diagram as code?
SOURCE_URL: https://docs.eraser.io/diagram-as-code
ORIGINAL_FILE: diagram-as-code.md
============================================================

# What is diagram as code?

## Diagram-as-code

Diagram-as-code is a way to **quickly draw beautiful diagrams using a simple DSL** instead of dragging boxes and arrows with your mouse.

<Figure src="/assets/4e4048e21bbd03a2a96c1ff4afc2dcaaecf4679474961ea7f6f58d19e32a10cb-diagram-export-11-4-2024-9_31_28-AM.png" alt="Four diagrams generated from Eraser DSL: a cloud architecture with API gateway, Lambda and worker nodes; an entity relationship diagram; a sequence diagram; and a flow chart." width="650px" />

## Types of diagrams

* [Flow Charts](/flow-charts): Visualize process flows, user flows, logic flows
* [Entity Relationship Diagrams](/entity-relationship-diagrams): Visualize data models
* [Cloud Architecture Diagrams](/cloud-architecture-diagrams): Visualize cloud infrastructure and data flow
* [Sequence Diagrams](/sequence-diagrams): Visualize system flows and interactions
* [BPMN Diagrams](/bpmn): Visualize business processes with pools and lanes

To place and style every element yourself instead, use a [freeform diagram](/freeform-diagrams).

## Why Diagram-as-code?

* **Faster to draw**: Most of the time drawing a diagram is spent on getting the boxes and arrows to look just right. Diagram-as-code allows you to skip all of that.
* **Beautiful by default**: Eraser's default layout and formatting automatically outputs beautiful diagrams.
* **Easy to maintain and update**: A simple change can trigger a tedious layout update when using a GUI to diagram. Using diagram-as-code, it is often just a one-liner change to the DSL.

============================================================
# PAGE: Verifying diagrams
SOURCE_URL: https://docs.eraser.io/diagram-verification
ORIGINAL_FILE: diagram-verification.md
============================================================

# Verifying diagrams

**Verify** checks a [freeform diagram](/freeform-diagrams) against what it should match and lists every issue. It never changes the diagram.

## Running a check

Select the diagram and click **Verify** in its toolbar. AI chat opens with "Verify this diagram" filled in – add a standard to check against if you like, such as "against AWS Well-Architected", then send it. Each check uses 1 AI credit.

<Figure src="/assets/diagram-verification-toolbar.png" alt="A selected freeform diagram with Verify in its toolbar" border />

## What it checks against

* The [models](/models) the diagram's elements are linked to, or that you attach
* Your [AI preset](/ai-presets) and [references](/references)
* The AI chats that built the diagram
* Any standard you name

If there's nothing to check against, Eraser tells you what to add.

## Reading the report

Click **View N issues** in the chat, or the issue count in the toolbar. Issues are grouped by source – hover over one to highlight it on the canvas. **Re-run** checks again, and **Not an issue** flags a wrong finding.

<Figure src="/assets/diagram-verification-report.png" alt="The verification report: issues grouped by source, one expanded, with its element highlighted on the canvas" border />

Team members who can edit the file can run checks. Anyone signed in who can open the file sees the latest report.

============================================================
# PAGE: Entity Relationship Diagrams (ERD)
SOURCE_URL: https://docs.eraser.io/entity-relationship-diagrams
ORIGINAL_FILE: entity-relationship-diagrams.md
============================================================

# Entity Relationship Diagrams (ERD)

Visualize data models represented as **entities**, **attributes**, and **relationships**. Diagrams are created using simple [syntax](/erd-syntax).

![](/assets/235a03b-ERD.png)

============================================================
# PAGE: ERD examples
SOURCE_URL: https://docs.eraser.io/erd-examples
ORIGINAL_FILE: erd-examples.md
============================================================

# ERD examples

Here are some examples of entity relationship diagrams (ERDs) you can create in Eraser:

## Chat App

```eraser
users [icon: user, color: blue] {
    id string pk
    displayName string
    team_role string
    teams string
}

teams [icon: users, color: blue] {
    id string pk
    name string
}

workspaces [icon: home] {
    id string
    createdAt timestamp
    folderId string
    teamId string
}

folders [icon: folder] {
    id string
    name string
}

chat [icon: message-circle, color: green] {
    duration number
    startedAt timestamp
    endedAt timestamp
    workspaceId string
}

invite [icon: mail, color: green] {
    inviteId string
    type string
    workspaceId string
    inviterId string
}

users.teams <> teams.id
workspaces.folderId > folders.id
workspaces.teamId > teams.id
chat.workspaceId > workspaces.id
invite.workspaceId > workspaces.id
invite.inviterId > users.id
```

Open in [Eraser](https://app.tryeraser.com/workspace/kEyfkVorqhBSbL8SYFJm) to duplicate.

![](/assets/8d12bd9-image.png)

<br />

## Calendar Booking App

```eraser
User [icon: user] {
  id Int pk
  username String
  email String
  avatar String
  createdDate DateTime
}

Booking [icon: clock] {
  id Int pk
  userId Int
  title String
  startTime DateTime
  endTime DateTime
  location String
  eventTypeId Int
  destinationCalendarId Int
}

EventType [icon: list] {
  id Int pk
  userId Int
  teamId Int
  hidden Boolean
  length Int
}

ApiKey [icon: key]{
  id String pk
  userId Int
  appId String
  hashedKey String
}

App [icon: grid] {
  slug String
  dirName String
  keys Json
  createdAt DateTime
}

Webhook [icon: link] {
  id String pk
  userId Int
  appId String
  active Boolean
}

DestinationCalender [icon: calendar] {
  id Int pk
  userId Int
  integration String
  eventTypeId Int
}

// Booking.eventtType < EventType.id
Webhook.appId > App.slug
Webhook.userId > User.id
// Webhook.eventTypeId > EventType.id
App.slug > ApiKey.appId
User.id < Booking.userId
EventType.userId <> User.id
User.id > ApiKey.userId
DestinationCalender.id > Booking.destinationCalendarId
DestinationCalender.userId < User.id
DestinationCalender.eventTypeId < EventType.id
```

Open in [Eraser](https://app.tryeraser.com/workspace/CYEbanrVIJCMawsBiTJx) to duplicate.

![](/assets/0bce62d-image.png)

## Form Builder App

```eraser
User [icon: user] {
  id Int
  firstname String
  lastname String
  email String
  emailVerified DateTime
}

Form [icon: check-square] {
  id String
  ownerId Int
  name String
  formType FormType
  createdAt DateTime
}

Pipeline [icon: filter] {
  id String
  name String
  formId String
  events PipelineEvent
  createdAt DateTime
}

SessionEvent [icon: zap]{
  id String
  submissionSessionId String
  type String
  createdAt DateTime
}

SubmissionSession [icon: clock]{
  id String
  formId String
  createdAt DateTime
}

NoCodeForm [icon: check-square] {
  id String
  published Boolean
  closed Boolean
  formId String
}

User.id < Form.ownerId
Form.id < Pipeline.formId
Form.id < SubmissionSession.formId
Form.id < NoCodeForm.formId
SubmissionSession.id < SessionEvent.submissionSessionId
```

Open in [Eraser](https://app.tryeraser.com/workspace/flfUIEzzywMpjYL7ZC0C) to duplicate.

![](/assets/bddf0e9-image.png)

<br />

============================================================
# PAGE: ERD syntax
SOURCE_URL: https://docs.eraser.io/erd-syntax
ORIGINAL_FILE: erd-syntax.md
============================================================

# ERD syntax

## Entities

Entities correspond to database tables or similar. Entities contain attributes.

Entity definitions consist of a name followed by `{ }`. For example, `users` is the name of the below entity and it contains attributes `id` and `displayName`.

```eraser
users {
id string
displayName string
}
```

<Figure src="/assets/5f7c92b-image.png" alt="Entity relationship diagram rendered from the code above, with an entity “users” and attributes id and displayName." width="225px" />

<br />

It is possible for entities to contain nothing like the below.

```eraser
users { }
```

<Figure src="/assets/2f9153e-image.png" alt="Entity relationship diagram rendered from the code above, with an empty entity “users”." width="225px" />

Entity names are required to be unique.

## Attributes

Attributes correspond to database table columns or similar.

Attribute definitions occur within an entity definition. They consist of a `name`, `type` (optional), and `metadata` (optional) delimited by the space character. Here is an example:

```eraser
users {
id string pk
}
```

<Figure src="/assets/167bdc2-image.png" alt="Entity relationship diagram rendered from the code above, with an entity “users” and the attribute id string pk." width="225px" />

Everything after the type is metadata, shown as written: for example `pk`, `fk` or `unique not null`. Wrap a type in double quotes when it contains a space:

```eraser
products {
  id int pk
  format "enum(DVD, Blu-ray)"
  price decimal(10,2)
}
```

Outside of a definition (e.g. in a relationship statement), attributes are referred to following the entity that they belong to, separated by a `.`. Here is an example:

```eraser
users.teamId > teams.id
```

<br />

## Properties

Properties are key-value pairs enclosed in `[ ]` brackets that can be appended to entity definitions. Properties are optional.

It is possible to set multiple properties like shown below:

```eraser
users [icon: user, color: blue] {
 // ...rows
}
```

<Figure src="/assets/8e957c8-image.png" alt="Entity relationship diagram with a blue “users” entity with a user icon, connected from its teamId attribute to the id attribute of a “teams” entity." width="550px" />

<br />

Here are the properties that are allowed:

| Property    | Description                          | Value                                                                   | Default value |
| :---------- | :----------------------------------- | :---------------------------------------------------------------------- | :------------ |
| `icon`      | Attached icons                       | Icon names (e.g. `aws-ec2`). See [Icons](/icons) page for full list. |               |
| `color`     | Stroke and fill color, when possible | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                   |               |
| `colorMode` | Fill color lightness                 | `pastel`, `bold`, `outline`                                             | `pastel`      |
| `styleMode` | Embellishments                       | `shadow`, `plain`, `watercolor`                                         | `shadow`      |
| `typeface`  | Text typeface                        | `rough`, `clean`, `mono`                                                | `rough`       |
| `textSize`  | Text size                 | `small`, `medium`, `large`                                                                                                                                                                                                                       | `small`               |

Here are the lists of icon names:

* [General Icons](/icons#general-icons)
* [Tech Logos](/icons#tech-logos)
* [AWS Icons](/icons#aws-icons)
* [Google Cloud Icons](/icons#google-cloud-icons)
* [Azure Icons](/icons#azure-icons)


## Relationships

Relationships show the attribute-level relations between entities.

Here is an example:

```eraser
users.teamId > teams.id
```

<Figure src="/assets/4d44cf6-image.png" alt="Entity relationship diagram rendered from the code above, with 1 connection." width="550px" />

It is possible to omit the attribute-level and simply show entity-level relations like this:

```eraser
users > teams
```

<Figure src="/assets/107892f-image.png" alt="Entity relationship diagram rendered from the code above, with 1 connection." width="500px" />

The type of connecting line represents the cardinality between the two entities. Here are the types:

| Connector | Syntax | Description |
| --- | --- | --- |
| ![](/assets/07b00c8-one-to-many.svg) | `<` | One-to-many |
| ![](/assets/9fb1ca3-many-to-one.svg) | `>` | Many-to-one |
| ![](/assets/5468d1b-one-to-one.svg) | `-` | One-to-one |
| ![](/assets/965c3c4-many-to-many.svg) | `<>` | Many-to-many |

If a relationship statement contains a name that has not been previously defined as an entity or attribute, an entity or attribute with that name will be created.

Here are the properties that are allowed on relationships (lines):

| Property | Description | Example                                   |
| :------- | :---------- | :---------------------------------------- |
| `color`  | Line color  | `users.teamId > teams.id: [color: green]` |

The `:` before the `[ ]` is required. Without it, the relationship is dropped.

## Icons

Here's a [list of all the icons you can use with diagram-as-code](/icons).

## Escape string

Certain reserved characters are not allowed in entity or attribute names. However, you can still use these characters by wrapping the entire entity or attribute name in quotes `" "`.

```eraser
"CI/CD" [icon: gear] {
    id string pk
}
```

A name whose first word is a diagram keyword is read as that keyword instead: `title`, `legend`, `colorMode`, `styleMode`, `typeface`, `textSize` and `notation`, in any case. Wrap such names in quotes too:

```eraser
"legend" {
    id string pk
}
```

## Comments

Text after `//` is a comment and is ignored.

```eraser
// This line is a comment
```

## Title


```eraser
title Billing data model
```

## Styling


| Property    | Values                          | Default value | Syntax example        |
| :---------- | :------------------------------ | :------------ | :-------------------- |
| `colorMode` | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`      |
| `styleMode` | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow`    |
| `typeface`  | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`      |
| `notation`  | `chen`, `crows-foot`            | `chen`        | `notation crows-foot` |
| `textSize`  | `small`, `medium`, `large`      | `small`       | `textSize medium`     |

## Legends


### Legend properties


Here is the list of positions:


### Legend item properties


| Property   | Description       | Value                                                         |
| :--------- | :---------------- | :------------------------------------------------------------ |
| label      | Text label        | Any string. Enclose in double quotes if it contains a comma, colon or bracket. |
| connection | Connection swatch | Arrow types (e.g. `-->` or `<>`).                             |
| color      | Color swatch      | Color name (e.g. `blue`) or hex code (e.g. `#000000`)         |
| icon       | Icon swatch       | Icon names (e.g. `aws-ec2`). See Icons page for full list.    |
| shape      | Shape swatch      | Shape names (e.g. `diamond` or `oval`).                       |


<br />


<br />

============================================================
# PAGE: File-to-diagram
SOURCE_URL: https://docs.eraser.io/file-to-diagram
ORIGINAL_FILE: file-to-diagram.md
============================================================

# File-to-diagram

## What is file-to-diagram?

Upload a file and Eraser AI converts it into an editable diagram – great for redrawing a screenshot, turning a legacy Visio/draw\.io file, spreadsheet, or slide deck into a native Eraser diagram, or drawing what your Terraform describes.

## How to use it

1. Open the AI sidebar and upload a file – browse, drag in, or paste.
2. Add an optional prompt, then generate.


<Figure src="/assets/f5bd3b6437e086c3d927f2a55ba2f5855b7009151017d1cf8d911035e281d5d0-image.png" alt="" width="550px" border />


## Supported file types

| Category            | Formats                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------- |
| **Images**          | PNG, JPEG, WebP                                                                             |
| **Documents**       | PDF, Word (`.docx`), Markdown (`.md`, `.markdown`)                                          |
| **Spreadsheets**    | Excel (`.xlsx`), CSV                                                                        |
| **Presentations**   | PowerPoint (`.pptx`)                                                                        |
| **Diagram files**   | Visio (`.vsdx`), draw\.io (`.drawio`)                                                       |
| **Code and config** | JSON (`.json`), YAML (`.yaml`, `.yml`), Terraform and HCL (`.tf`, `.hcl`), Bicep (`.bicep`) |
| **Terraform state** | `.tfstate`, `.tfstate.json`                                                                 |

Maximum **10 MB** per file. Visio and draw\.io files are converted into native, editable Eraser diagrams – not flat images.

Terraform state is summarized before it reaches the AI; other files are sent in full, so remove secrets first. `.tfvars` files aren't accepted.

============================================================
# PAGE: Flow chart examples
SOURCE_URL: https://docs.eraser.io/flow-chart-examples
ORIGINAL_FILE: flow-chart-examples.md
============================================================

# Flow chart examples

Here are some examples of diagrams you can create.

## Issue Triage Flow

```eraser
// Nodes and groups
Issue type? [shape: oval, icon: file-text]

BugPath [color: red] {
  Bug [icon: bug, color: red]
  Duplicate? [shape: diamond, icon: copy]
  Mark duplicate [shape: oval, icon: copy]
  Has repro? [shape: diamond, icon: repeat]
  Ask for repro [shape: oval, icon: repeat]
}

FeaturePath [color: green] {
  Feature [icon: zap, color: green]
  Well specced? [shape: diamond, icon: check-square]
  Can be package? [shape: diamond, icon: package]
  Define as package [shape: oval, icon: package]
}

Issue ready to claim [shape: oval, icon: send]

// Relationships
Issue type? > Bug
Bug > Duplicate?
Duplicate? > Mark duplicate: Yes
Duplicate? > Has repro?: No
Has repro? > Issue ready to claim: Yes
Has repro? > Ask for repro: No
Issue type? > Feature
Feature > Can be package?
Can be package? > Well specced?: No
Can be package? > Define as package: Yes
Well specced? > Issue ready to claim: Yes
```

Open in [Eraser](https://app.eraser.io/workspace/BUEjixtc6JfjHUBX9wO1?origin=share) to duplicate.

<Figure src="/assets/2ec2d41-image.png" alt="" width="550px" />

## Price Lookup Flow

```eraser
// Define nodes and relationships "A > B"
Start [shape: oval, icon: flag] > Read keywords from Excel [icon: excel]
Read keywords from Excel > Establish Amazon API connection [icon: amazon]
Establish Amazon API connection > Wait for user input [shape: diamond, icon: user]
Wait for user input > Search for keyword on Amazon[icon: search]: User selects keyword
Search for keyword on Amazon > Retrieve item price [icon: dollar-sign] 
Retrieve item price > Output result to Excel [icon: excel] 
Output result to Excel > End
Wait for user input > Close modal [icon: x]: User clicks cancel
Close modal > End [shape: oval, icon: check]

// Define Groups
For each keyword in the list [icon: repeat] {
  Search for keyword on Amazon
  Retrieve item price 
  Output result to Excel
}
```

Open in [Eraser](https://app.eraser.io/workspace/cPUbUjZ084EaB6Z3qPPo?origin=share) to duplicate.

<Figure src="/assets/0ef5e94-image.png" alt="" width="300px" />

============================================================
# PAGE: Flow chart syntax
SOURCE_URL: https://docs.eraser.io/flow-chart-syntax
ORIGINAL_FILE: flow-chart-syntax.md
============================================================

# Flow chart syntax

## Nodes

A node is the most basic building block in a flow chart.

Node definitions consist of a name followed by an optional set of properties. For example, `Start` is the name of below node and it has a `shape` property which is set to `oval`.

```eraser
Start [shape: oval]
```

<Figure src="/assets/48546b3-image.png" alt="Flow chart rendered from the code above, with the node Start." width="150px" />

Node names are required to be unique.

Nodes support `shape`, `icon`, `color`, and `label` properties. More on properties below.

## Groups

A group is a container that can encapsulate nodes and groups.

Group definitions consist of a name followed by `{ }`. For example, `Loop` is the name of the below group and it contains `Issue1`, `Issue2`, and `Issue3` nodes.

```eraser
Loop {
  Issue1, Issue2, Issue3
}
```

<Figure src="/assets/26a8a15-image.png" alt="Flow chart rendered from the code above, with a group “Loop” and the node Issue1, Issue2, Issue3." width="500px" />

Nodes (or groups) inside a group can be enumerated either with `,` or new lines as separators. Below results in the same but uses new lines to separate each node.

```eraser
Loop {
  Issue1
  Issue2
  Issue3
}
```

Group names are required to be unique.

Groups can be nested. In the below example, the `Outer Loop` group contains the `Inner Loop` group.

```eraser
Outer Loop {
	Inner Loop {
		Issue1
		Issue2    
	}
	Issue3
}
```

<Figure src="/assets/110a93b-image.png" alt="Flow chart rendered from the code above, with group “Outer Loop” containing group “Inner Loop” and nodes Issue1, Issue2 and Issue3." width="500px" />

Groups support `icon`, `color`, and `label` properties.

## Properties

Properties are key-value pairs enclosed in `[ ]` brackets that can be appended to definitions of nodes and groups. Properties are optional.

Here are the properties that are allowed:

| Property    | Description               | Value                                                                                                                                                                                                                                            | Default Value         |
| :---------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| `shape`     | Shape of node             | Shape names (e.g. `diamond` or `oval`).                                                                                                                                                                                                          | `rectangle`           |
| `icon`      | Icon                      | Icon names (e.g. `aws-ec2`). See [Icons](/icons) page for full list.                                                                                                                                                                          |                       |
| `color`     | Stroke and fill color     | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                                                                                                                                                                                                                            |                       |
| `label`     | Text label                | Any string. Enclose in double quotes (e.g. `"Step 1: triage"`) if it contains a comma, colon, semicolon, quote, bracket or brace. Allows multiple nodes and groups to have the same `label`.                                                                                                    | Name of node or group |
| `link`      | Internal or external link | A fully fledged URL in double quotes (e.g. `"https://my-internal-docs.io/api-docs"`). Supports the full gamut of external links and Eraser-specific links: diagrams, headers, and files in Eraser. |                       |
| `colorMode` | Fill color lightness      | `pastel`, `bold`, `outline`                                                                                                                                                                                                                      | `pastel`              |
| `styleMode` | Embellishments            | `shadow`, `plain`, `watercolor`                                                                                                                                                                                                                  | `shadow`              |
| `typeface`  | Text typeface             | `rough`, `clean`, `mono`                                                                                                                                                                                                                         | `rough`               |
| `textSize`  | Text size                 | `small`, `medium`, `large`                                                                                                                                                                                                                       | `small`               |
| `wrap`      | Label wrapping            | `on`, `off`. With `off`, labels break only at `\n`. | `on` |

Here is the list of shapes:

* `rectangle` (default), `circle`, `cylinder`, `diamond`, `document`, `ellipse`, `hexagon`, `oval`, `parallelogram`, `star`, `trapezoid`, `triangle`

Here are the lists of icon names:

* [AWS Icons](/icons#aws-icons)
* [Google Cloud Icons](/icons#google-cloud-icons)
* [Azure Icons](/icons#azure-icons)
* [Tech Logos](/icons#tech-logos)
* [General Icons](/icons#general-icons)

The `label` property is useful if you want the node's (or group's) label and name to be distinct. By default, the `label` is set as the node name. But because node names are required to be distinct, you will need to use the `label` property if you have two nodes with the exact same label.

```eraser
// Names need to be distinct, but labels can overlap
Start_A [label: start]
Start_B [label: start]
```


It is possible to set multiple properties by separating them using `,` like shown below:

```eraser
Start [shape: oval, icon: flag]
```

## Connections

Connections represent relationships between nodes and groups. They can be created between nodes, between groups, and between nodes and groups.

Here is an example of a connection between two nodes:

```eraser
Issue > Bug
```

<Figure src="/assets/3eeeac3-image.png" alt="Flow chart rendered from the code above, with nodes Issue and Bug and 1 connection between them." width="150px" />

Here are the types of connectors:

| Connector | Syntax | Description |
| --- | --- | --- |
| ![](/assets/c0e10e5-left-to-right-arrow.svg) | `>` | Left-to-right arrow |
| ![](/assets/cdb95bd-right-to-left-arrow.svg) | `<` | Right-to-left arrow |
| ![](/assets/b68e2d9-bi-directional-arrow.svg) | `<>` | Bi-directional arrow |
| ![](/assets/d880fbb-line.svg) | `-` | Line |
| ![](/assets/bc3c932-dotted-line.svg) | `--` | Dashed line |
| ![](/assets/f45d160-dotted-arrow.svg) | `-->` | Dashed arrow |

`<--` and `<-->` are the dashed versions of `<` and `<>`.

The connector type sets the arrowheads and dashes, while the [`connectorStyle`](/styling#connectorstyle) property sets the line's path: elbow (default), straight or arc.

### Connection label

It is possible to add a label to a connection. Here is an example:

```eraser
Issue > Bug: Triage
```

<Figure src="/assets/9a1104f-Relationship_labels.png" alt="Flow chart rendered from the code above, with 1 connection." width="125px" />

### Branching connections

It is possible to create one-to-many connections in a single statement. Here is an example:

```eraser
Issue > Bug, Feature
```

<Figure src="/assets/0896972-image.png" alt="Flow chart rendered from the code above, with nodes Issue, Bug and Feature and 2 connections." width="300px" />

### Chained connections

It is also possible to "chain" a sequence of connection statements in a single statement

```eraser
Issue > Bug > Duplicate?
```

<Figure src="/assets/19d4eb8-image.png" alt="Flow chart rendered from the code above, with nodes Issue, Bug and Duplicate? and 2 connections." width="125px" />

A chained connection can't have a label.

If a connection statement contains a name that has not been previously defined as a node or a group, a blank node with that name will be created.

Define a node, with its properties and inside its group, before the first connection that uses it. Defining it after that shows a duplicate-name error, and the node stays outside its group.

### Connection properties

Here are the properties that are allowed on connections (lines):

| Property | Description | Example |
| :------- | :---------- | :------ |
| `color`  | Line color  | `Issue > Bug: Triage [color: green]`<br />`Issue > Bug: [color: green]` |
| `wrap`   | Label wrapping: `on` or `off` | `Issue > Bug: Triage before the weekly planning meeting [wrap: off]` |
| `connectorStyle` | Line path: `elbow` (default), `straight` or `arc`. See [Styling](/styling#connectorstyle). | `Issue > Bug: [connectorStyle: arc]` |

Connection properties go after the `:`. Without it, `Issue > Bug [color: green]` colors the `Bug` node instead of the line.


## Icons

Here's a [list of all the icons you can use with diagram-as-code](/icons).

## Escape string

Certain characters are not allowed in node and group names because they are reserved. However, you can still use these characters by wrapping the entire node or group name in quotes `" "`.

```eraser
User > "https://localhost:8080": GET
```

A name whose first word is a diagram keyword is read as that keyword instead: `title`, `direction`, `legend`, `colorMode`, `styleMode`, `typeface`, `textSize`, `layout`, `wrap` and `connectorStyle`, in any case. Wrap such names in quotes too:

```eraser
"Title check" > Publish
```

## Comments

Text after `//` is a comment and is ignored.

```eraser
// This line is a comment
```

## Title


```eraser
title Issue triage
```

## Direction

The direction of the flow chart can be changed using the `direction` statement. Allowed directions are:

* `direction down` (default)
* `direction up`
* `direction right`
* `direction left`

The direction statement can be placed anywhere in the code like this:

```eraser
direction right
```

<Figure src="/assets/c324846c63b87f7837f0c62e8414d58325a849c840a7d04f136d84ebdaf8c794-diagram-export-11-4-2024-9_33_26-AM.png" alt="`direction right` has been applied to the flow chart" />

## Styling


| Property         | Values                          | Default value | Syntax example            |
| :--------------- | :------------------------------ | :------------ | :------------------------ |
| `colorMode`      | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`          |
| `styleMode`      | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow`        |
| `typeface`       | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`          |
| `wrap`           | `on`, `off`                     | `on`          | `wrap off`                |
| `textSize`       | `small`, `medium`, `large`      | `small`       | `textSize medium`         |
| `connectorStyle` | `elbow`, `straight`, `arc`      | `elbow`       | `connectorStyle straight` |

With `wrap off`, labels break only at `\n` instead of wrapping. It applies to everything defined after it; for a single node, group or connection, use the `wrap` property.

```eraser
wrap off
Ticket [label: "Ticket\nINC-2026-000417"]
```

With `connectorStyle straight` or `connectorStyle arc`, connections defined after it are drawn as straight or curved lines instead of elbows; for a single connection, use the `connectorStyle` property. A node connected to itself, a node connected to a group it sits in, and several connections between the same two nodes are always drawn as elbows.

## Legends


### Legend properties


Here is the list of positions:


### Legend item properties


| Property   | Description       | Value                                                         |
| :--------- | :---------------- | :------------------------------------------------------------ |
| label      | Text label        | Any string. Enclose in double quotes if it contains a comma, colon or bracket. |
| connection | Connection swatch | Connection types (e.g. `-->` or `<>`). See Connections above. |
| color      | Color swatch      | Color name (e.g. `blue`) or hex code (e.g. `#000000`)         |
| icon       | Icon swatch       | Icon names (e.g. `aws-ec2`). See Icons page for full list.    |
| shape      | Shape swatch      | Shape names (e.g. `diamond` or `oval`).                       |

============================================================
# PAGE: Flow Charts
SOURCE_URL: https://docs.eraser.io/flow-charts
ORIGINAL_FILE: flow-charts.md
============================================================

# Flow Charts

Visualize your process flows, user flows, and logic flows represented as **nodes**, **groups**, and **relationships**. Diagrams are created using simple [syntax](/flow-chart-syntax).

![A flow chart with decision diamonds branching into separate paths.](/assets/16b3a2f-Flow_Charts.png)

When AI creates a flowchart, it creates a [freeform diagram](/freeform-diagrams) unless your team's [diagram format](/freeform-diagrams#diagram-format) is Code (DSL).

See examples:

* [Issue triage flow](/flow-chart-examples#issue-triage-flow)
* [Price lookup flow](/flow-chart-examples#price-lookup-flow)

============================================================
# PAGE: Freeform diagram examples
SOURCE_URL: https://docs.eraser.io/freeform-diagram-examples
ORIGINAL_FILE: freeform-diagram-examples.md
============================================================

# Freeform diagram examples

Each of these was generated in AI chat from the prompt shown, then tidied on the canvas. Paste a prompt into AI chat to make your own version.

## Cloud architecture

<Callout title="Prompt">
AWS architecture for a photo-sharing web app. Users hit CloudFront, which serves the React frontend from S3 and routes /api to API Gateway. API Gateway calls Lambda functions for uploads, feeds and auth; Cognito handles sign-in. Uploads land in an S3 bucket that triggers a thumbnail Lambda. Metadata is stored in DynamoDB, and SQS queues notification jobs for a worker Lambda that sends email through SES.
</Callout>

<Figure src="/assets/freeform-aws-architecture.png" alt="A freeform AWS architecture diagram: CloudFront, API Gateway, Lambda functions, S3, DynamoDB, SQS and SES arranged in five colored groups, with labeled connectors between them." width="720px" />

## Process across teams

<Callout title="Prompt">
Expense reimbursement process across three teams – Employee, Manager and Finance. The employee submits a report with receipts; the manager approves, rejects or asks for more info; reports over $5,000 need director sign-off; Finance checks policy, flags duplicates, and pays approved claims in the next payment run. Show each team as its own horizontal band.
</Callout>

<Figure src="/assets/freeform-expense-process.png" alt="A freeform process diagram with Employee, Manager and Finance bands, decision diamonds for the manager's decision and the $5,000 threshold, and steps from expense incurred to paid." width="720px" />

## Org chart

<Callout title="Prompt">
Org chart for a 40-person startup: CEO; CTO with Platform, Product Engineering and Data teams (each with a lead); VP Product with Design and Product Management; VP Sales with Account Executives, Solutions Engineers and Customer Success; Head of Operations with Finance and People.
</Callout>

<Figure src="/assets/freeform-org-chart.png" alt="A freeform org chart: a CEO box connected to four executives, each above a colored group holding their teams." width="720px" />

============================================================
# PAGE: Freeform JSON format
SOURCE_URL: https://docs.eraser.io/freeform-diagram-format
ORIGINAL_FILE: freeform-diagram-format.md
============================================================

# Freeform JSON format

A freeform diagram is stored as JSON – a title and a flat list of elements. It is what **Copy as JSON** gives you, what [git sync](/git-sync) writes to `.eraserdiagram` files, and what you paste onto the canvas or send to the [API](/reference/getting-started) or [MCP server](/mcp) to create a diagram without AI.

```json
{
  "title": "Checkout",
  "elements": [
    { "tag": "Shape", "id": "web", "shape": "rectangle",
      "x": 0, "y": 72, "width": 150, "height": 60,
      "color": "purple", "icon": "monitor",
      "texts": [{ "text": "Web app" }] },
    { "tag": "Group", "id": "backend",
      "x": 220, "y": 0, "width": 400, "height": 200,
      "color": "blue",
      "title": { "text": "Backend", "icon": "server" } },
    { "tag": "Icon", "id": "api", "icon": "node", "size": "md",
      "x": 280, "y": 80, "containerId": "backend",
      "texts": [{ "text": "API" }] },
    { "tag": "Icon", "id": "db", "icon": "postgres", "size": "md",
      "x": 520, "y": 80, "containerId": "backend",
      "texts": [{ "text": "Postgres" }] },
    { "tag": "Relationship", "from": "web", "to": "api",
      "label": "HTTPS" },
    { "tag": "Relationship", "from": "api", "to": "db", "label": "SQL" }
  ]
}
```

<Figure src="/assets/freeform-minimal-example.png" alt="The diagram rendered from the JSON above: a purple Web app shape connected by HTTPS to a Node API icon inside a Backend group, which connects by SQL to a Postgres icon." width="560px" />

## Elements

Every element has a `tag`. Shapes, icons, text, groups and dividers also need an `id` and an `x` and `y` – the top-left corner, in pixels. `width` and `height` are optional. A connector joins two elements by their `id`s in `from` and `to`.

| Tag            | Draws                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Shape`        | A shape with text and an optional icon. `shape` is `rectangle`, `oval`, `circle`, `ellipse`, `diamond`, `hexagon`, `parallelogram`, `trapezoid`, `triangle`, `cylinder`, `document` or `star`. |
| `Icon`         | An icon with a caption. `size` is `sm`, `md`, `lg` or `xl`.                                                                                                        |
| `Textbox`      | Standalone text, in Markdown.                                                                                                                                      |
| `Group`        | A container with an optional `title`. An element joins it by setting `containerId` to the group's `id`.                                                            |
| `Divider`      | A line with an optional `label`, at any angle or curved – see [Dividers](#dividers).                                                                              |
| `Relationship` | A connector, with an optional `label`.                                                                                                                             |

### Dividers

A divider runs from `start` to `end`, each an `[x, y]` point. `bend` curves it into an arc, in pixels – negative values curve the other way.

```json
{ "tag": "Divider", "id": "trust-boundary", "x": 300, "y": 0,
  "start": [300, 0], "end": [300, 320], "bend": 60,
  "label": "Trust boundary", "lineStyle": "dashed", "color": "red" }
```

Older JSON using `orientation` still works.

## Common properties

| Property                          | Value                                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `texts`                           | The text on a shape or icon, one entry per line: `[{ "text": "API" }]`                                                 |
| `icon`                            | An icon name from [Icons](/icons)                                                                                      |
| `color`                           | `white`, `yellow`, `green`, `blue`, `purple`, `red`, `orange`, `black`, or any CSS color                                |
| `startArrowhead`, `endArrowhead`  | `arrow`, `bar`, `dot`, `triangle`, `crowFootSingle`, `crowFootMany`, or `null` for none |
| `lineStyle`                       | `solid`, `dashed` or `dotted`                                                                                           |
| `connectorStyle`                  | `elbow` (the default), `straight` or `arc`                                                                              |

The quickest way to see any other property is to style an element on the canvas and use **Copy as JSON**.

## Using the JSON

- **Canvas** – paste the JSON onto the canvas to create the diagram.
- **Git sync** – an `.eraserdiagram` file is the line `freeform-diagram`, a blank line, then the JSON.
- **API** – send the elements as `freeformElements` to [`/api/render/elements`](/reference/generate-diagram-from-eraser-dsl), with `diagramType` set to `freeform-diagram`.
- **MCP** – pass the JSON as `code` to `manually_create_diagram`, with `diagramType` set to `freeform-diagram`.

============================================================
# PAGE: Freeform Diagrams
SOURCE_URL: https://docs.eraser.io/freeform-diagrams
ORIGINAL_FILE: freeform-diagrams.md
============================================================

# Freeform Diagrams

A freeform diagram is made of shapes, icons, groups, text and connectors that you place and style yourself, so it can take whatever form the content needs – an architecture diagram, an org chart, a roadmap, a wireframe.

<Figure src="/assets/freeform-aws-architecture.png" alt="A freeform AWS architecture diagram: CloudFront, API Gateway, Lambda functions, S3, DynamoDB, SQS and SES arranged in five colored groups, with labeled connectors between them." width="720px" />

AI creates architecture diagrams and flowcharts as freeform unless your team has chosen otherwise – see [Diagram format](#diagram-format). For more, see the [examples](/freeform-diagram-examples).

## Creating a freeform diagram

- **Insert menu** – press `/` on the canvas and choose **Freeform** to start from a starter diagram.
- **AI chat** – describe the diagram. Architecture diagrams, flowcharts, timelines, org charts, wireframes and Gantt charts come out as freeform. To be sure, ask for freeform.
- **Paste** – paste freeform [JSON](/freeform-diagram-format) or XML onto the canvas.
- **Drop a file** – drop a `.drawio` or `.eraserdiagram` file onto the canvas.

## Editing

Select an element to style it from the property bar – for a connector, that includes its arrowheads and routing: elbow, straight or arc. Dividers can be drawn at any angle; to curve one, drag the handle at its middle. To change the diagram with AI, select it and describe the change in AI chat.

**Verify** in a diagram's toolbar checks it against your models and standards – see [Verifying diagrams](/diagram-verification).

## Styling

[Custom styles](/custom-styles) have the most effect on freeform diagrams: a style's defaults fill in whatever an element doesn't set itself.

## Copying, exporting and syncing

- **Copy as JSON** / **Copy as XML** – under **Copy/Paste As** in the property bar's **…** menu. Paste the result onto any canvas to make a copy.
- **Export** – PNG, SVG and PDF, plus Visio, draw\.io and PowerPoint. See [Export](/export).
- **Git sync** – a freeform diagram syncs as an `.eraserdiagram` file holding its JSON. See [Git sync](/git-sync).

## Freeform and diagram as code

|               | Freeform                         | [Diagram as code](/diagram-as-code)           |
| ------------- | -------------------------------- | --------------------------------------------- |
| **Editing**   | On the canvas, or with AI        | In the code editor, or with AI                |
| **Layout**    | Wherever you place things        | Automatic, from the code                      |
| **Stored as** | [JSON](/freeform-diagram-format) | Eraser DSL                                    |
| **Types**     | Anything you can draw            | Architecture, flow chart, ERD, sequence, BPMN |

### Converting to freeform

Select an architecture diagram or flowchart written in code, open the **…** menu in the property bar, and choose **Convert to freeform**. Eraser adds a freeform copy and keeps the original.

### Diagram format

The **Diagram Format** team setting decides whether AI creates architecture diagrams and flowcharts as **Freeform** (the default) or **Code (DSL)**. Team admins change it on the [Team Settings page](https://app.eraser.io/dashboard/all?settings=team-settings).

## What freeform doesn't draw

Database tables, legends, pools and lanes don't render in a freeform diagram. Use an [entity relationship diagram](/entity-relationship-diagrams) for tables and a [BPMN diagram](/bpmn) for pools and lanes.

============================================================
# PAGE: Image-to-diagram
SOURCE_URL: https://docs.eraser.io/image-import
ORIGINAL_FILE: image-import.md
============================================================

# Image-to-diagram

You can import static image files (.png, .jpeg) and automatically convert them into editable diagrams in Eraser. This is especially useful for migrating diagrams from other tools like Lucidchart, Visio, draw.io, or even photos of hand-drawn diagrams.

## How to import an image into a diagram

1. Open AI sidebar and click on the [+] button.
2. Select "Image" and select an image file.
3. Prompt "Re-draw this diagram".

<Figure src="/assets/3103a69cfe20fde8c0914e96ef26ba331ae2a035146708dafb83d4d5e7e7d695-image.png" alt="" border />

<br />

============================================================
# PAGE: Sequence diagram examples
SOURCE_URL: https://docs.eraser.io/sequence-diagram-examples
ORIGINAL_FILE: sequence-diagram-examples.md
============================================================

# Sequence diagram examples

Here are some examples of sequence diagrams you can create in Eraser:

```eraser
Web App [icon: layout] > DB [icon: database]: Start transaction
Web App > Cloud Fx [icon: function]: Call function
Cloud Fx > API [icon: cloud-cog]: Create session
API > Cloud Fx: Session info
Cloud Fx > DB: Create tx record
Cloud Fx > API: Request access token
API > Cloud Fx: Access token
Cloud Fx > Web App: Token and transaction info
Web App > API: Complete transaction
alt [label: If successful]{
  API > Web App: Transaction confirmation
}
else [label: If failed]{
  API > Web App: Transaction cancellation
}
Web App > DB: Create tx record
Web App > API: Subscribe to transaction changes
activate API 
API > API: Ongoing events
API > Web App: Push events
deactivate API
```

Open in [Eraser](https://app.tryeraser.com/workspace/6F3Ni3VjmAbfcpAqMF4P) to duplicate.

![](/assets/40efa6a-image.png)

<br />

============================================================
# PAGE: Sequence diagram syntax
SOURCE_URL: https://docs.eraser.io/sequence-diagram-syntax
ORIGINAL_FILE: sequence-diagram-syntax.md
============================================================

# Sequence diagram syntax

Each line in a sequence diagram consists of two **columns** (i.e. entities), an **arrow** (i.e. direction of flow), and a **message**. The two columns are separated by the `>` arrow and the message is prepended with the `:`.

Here is an example:

```eraser
Web App > DB: Start transaction
```

<Figure src="/assets/53183e1-image.png" alt="Sequence diagram rendered from the code above, with 1 connection." width="300px" />

Here are the types of arrows:

| Arrow | Syntax | Description |
| --- | --- | --- |
| ![](/assets/c0e10e5-left-to-right-arrow.svg) | `>` | Left-to-right arrow |
| ![](/assets/cdb95bd-right-to-left-arrow.svg) | `<` | Right-to-left arrow |
| ![](/assets/b68e2d9-bi-directional-arrow.svg) | `<>` | Bi-directional arrow |
| ![](/assets/d880fbb-line.svg) | `-` | Line |
| ![](/assets/bc3c932-dotted-line.svg) | `--` | Dashed line |
| ![](/assets/f45d160-dotted-arrow.svg) | `-->` | Dashed arrow |

`<--` and `<-->` are the dashed versions of `<` and `<>`.

Each line is parsed in sequential order from top to bottom and rendered in the diagram the same way.

Column names are required to be unique. If a line refers to a column name that hasn't been used in prior lines, a new column will be created.

## Properties

Properties are key-value pairs enclosed in `[ ]` brackets that can be appended to column names. Properties are optional.

It is possible to set multiple properties like shown below:

```eraser
Web App [icon: monitor, color: blue] > DB [icon: database, color: green]: Start transaction 
```

<Figure src="/assets/0376a8a-image.png" alt="Sequence diagram rendered from the code above, with 1 connection." width="300px" />

Here are the properties that are allowed on columns:

| Property    | Description               | Value                                                                                                                                                                                                                                            | Default value |
| :---------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------ |
| `icon`      | Attached icons            | Icon names (e.g. `aws-ec2`). See [Icons](/icons) page for full list.                                                                                                                                                                          |               |
| `color`     | Stroke and fill color     | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                                                                                                                                                                                            |               |
| `label`     | Text label                | Any string. Enclose in double quotes (e.g. `"API: v2"`) if it contains a comma, colon, semicolon, quote, bracket or brace. Allows multiple columns to have the same `label`.                                                                                                             |               |
| `link`      | Internal or external link | A fully fledged URL in double quotes (e.g. `"https://my-internal-docs.io/api-docs"`). Supports the full gamut of external links and Eraser-specific links: diagrams, headers, and files in Eraser. |               |
| `colorMode` | Fill color lightness      | `pastel`, `bold`, `outline`                                                                                                                                                                                                                      | `pastel`      |
| `styleMode` | Embellishments            | `shadow`, `plain`, `watercolor`                                                                                                                                                                                                                  | `shadow`      |
| `typeface`  | Text typeface             | `rough`, `clean`, `mono`                                                                                                                                                                                                                         | `rough`       |
| `textSize`  | Text size                 | `small`, `medium`, `large`                                                                                                                                                                                                                       | `small`               |

Here are the lists of icon names:

* [General Icons](/icons#general-icons)
* [Tech Logos](/icons#tech-logos)
* [AWS Icons](/icons#aws-icons)
* [Google Cloud Icons](/icons#google-cloud-icons)
* [Azure Icons](/icons#azure-icons)

The `label` property is useful if you want the column label and name to be distinct. By default, the `label` is set as the column name. But because column names are required to be distinct, you will need to use the `label` property if you have two columns with the exact same label.

```eraser
// Names need to be distinct, but labels can overlap
Server1 [label: server]
Server2 [label: server]
```

Here are the properties that are allowed on arrows (lines):

| Property | Description | Example |
| :------- | :---------- | :------ |
| `color`  | Line color  | `Web App > DB: Start transaction [color: blue]`<br />`Web App > DB: [color: blue]` |


## Blocks

**Blocks** are groupings of messages that represent control flow. They can be used to express loops, if-else logic, parallel processing, and break execution.

Block definitions consist of a block type followed by `{ }`. It can have an optional `label` property. For example, the below `opt` (optional) block has a label `if complete`. The block contains a single message from `Server` to `Client`.

```eraser
opt [label: if complete] {
 Server > Client: Success
}
```

<Figure src="/assets/7e5f5e7-image.png" alt="Sequence diagram rendered from the code above, with an “opt” block labelled “if complete” around the message Success from Server to Client." width="300px" />

There are 5 built-in block types, each representing a type of control flow.

| Type           | Description |
| :------------- | :---------- |
| `loop`         | Loop        |
| `alt` (`else`) | Alternative |
| `opt`          | Optional    |
| `par` (`and`)  | Parallel    |
| `break`        | Break       |

<Figure src="/assets/2a72b9a-sequence_diagram_blocks.png" alt="A sequence diagram with a labelled block grouping several messages together." width="650px" />

It is possible to create connected blocks in the case of the `alt` (paired with `else`) and `par` (paired with `and`) blocks.

```eraser
alt [label: if complete] {
 Server > Client: Success
}
else [label: if failed] {
 Server > Client: Failure
}
```

<Figure src="/assets/22bc493-image.png" alt="Sequence diagram rendered from the code above, with groups “alt” and “else” and 2 connections between them." width="300px" />

Here are all the block properties that are allowed:

| Property | Description                    | Value                                                                  |
| :------- | :----------------------------- | :--------------------------------------------------------------------- |
| `label`  | Add a label to the block       | Block label. Can be any string.                                        |
| `icon`   | Add an icon to the block label | Icon names (e.g. `aws-ec2`). See [Icons](/icons) page for full list |
| `color`  | Specify a color for the block  | Color name (e.g. `blue`) or hex code (e.g. `#000000`)                  |

## Activations

**Activations** represent the time during which a column (an actor or resource) is actively performing an action.

A pair of `activate` and `deactivate` statements define a single activation. The `activate` and `deactivate` keyword is followed by the column name.

```eraser
Client > Server: Data request
activate Server
Server > Client: Return data
deactivate Server
```

<Figure src="/assets/b97e9bc-image.png" alt="Sequence diagram rendered from the code above, with an activation bar on the Server column from the Data request message to the Return data message." width="300px" />

## Column order

Columns appear in the order they are first used. To set the order, list column names after `order`. Columns you leave out follow the listed ones.

```eraser
order Server, Client
Client > Server: Data request
```

## Escape string

Certain characters are not allowed in column names because they are reserved. However, you can still use these characters by wrapping the entire column name in quotes `" "`.

```eraser
User > "https://localhost:8080": GET
```

A name whose first word is a diagram keyword is read as that keyword instead: `title`, `order`, `column`, `actor`, `activate`, `deactivate`, `legend`, `else`, `and`, `colorMode`, `styleMode`, `typeface`, `textSize` and `autoNumber`, in any case. Wrap such names in quotes too:

```eraser
"Order Service" > Payments: Charge card
```

## Comments

Text after `//` is a comment and is ignored.

```eraser
// This line is a comment
```

## Title


```eraser
title Checkout
```

## Styling


| Property     | Values                          | Default value | Syntax example     |
| :----------- | :------------------------------ | :------------ | :----------------- |
| `colorMode`  | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`   |
| `styleMode`  | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow` |
| `typeface`   | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`   |
| `autoNumber` | `on`, `nested`, `off`           | `off`         | `autoNumber on`    |
| `textSize`   | `small`, `medium`, `large`      | `small`       | `textSize medium`  |

## Legends


### Legend properties


Here is the list of positions:


### Legend item properties


| Property   | Description       | Value                                                         |
| :--------- | :---------------- | :------------------------------------------------------------ |
| label      | Text label        | Any string. Enclose in double quotes if it contains a comma, colon or bracket. |
| connection | Connection swatch | Arrow types (e.g. `-->` or `<>`). See the arrow types above.  |
| color      | Color swatch      | Color name (e.g. `blue`) or hex code (e.g. `#000000`)         |
| icon       | Icon swatch       | Icon names (e.g. `aws-ec2`). See Icons page for full list.    |
| shape      | Shape swatch      | Shape names (e.g. `diamond` or `oval`).                       |

============================================================
# PAGE: Sequence Diagrams
SOURCE_URL: https://docs.eraser.io/sequence-diagrams
ORIGINAL_FILE: sequence-diagrams.md
============================================================

# Sequence Diagrams

Visualize your system flows using sequence diagrams. Each vertical **column** represents an entity (e.g. user, server, DB) and **arrows** between the columns represent the flow of information or requests. Diagrams are created using simple [syntax](/sequence-diagram-syntax).

![A sequence diagram with lifelines exchanging messages in order down the page.](/assets/b3400e4-Sequence_Diagram.png)

============================================================
# PAGE: Styling
SOURCE_URL: https://docs.eraser.io/styling
ORIGINAL_FILE: styling.md
============================================================

# Styling

Eraser's diagram-as-code offers basic styling options which can be applied at the diagram-level or the node or group level. 

Here's an overview of all the syntax.

| Property         | Values                          | Default value | Syntax example            |
| :--------------- | :------------------------------ | :------------ | :------------------------ |
| `colorMode`      | `pastel`, `bold`, `outline`     | `pastel`      | `colorMode bold`          |
| `styleMode`      | `shadow`, `plain`, `watercolor` | `shadow`      | `styleMode shadow`        |
| `typeface`       | `rough`, `clean`, `mono`        | `rough`       | `typeface clean`          |
| `textSize`       | `small`, `medium`, `large`      | `small`       | `textSize medium`         |
| `wrap`           | `on`, `off`                     | `on`          | `wrap off`                |
| `connectorStyle` | `elbow`, `straight`, `arc`      | `elbow`       | `connectorStyle straight` |

## `colorMode`

Color mode gives you the ability to control the lightness of the fill colors

* `pastel`: Generally lighter fill (default)
* `bold`: Generally darker fill
* `outline`: Transparent fill

Here are examples of `colorMode` being applied across diagram types.

<Figure src="/assets/ae56b4d-image.png" alt="colorMode pastel, bold and outline applied to the same cloud architecture diagram, entity relationship diagram, sequence diagram and flow chart." />

Here are syntax examples of `colorMode` being applied at the diagram level and at the node level:

```eraser
// diagram level application
colorMode bold

// node level application
Server [color: green, colorMode: bold]

```

## `styleMode`

Style mode gives you the ability to apply embellishments.

* `shadow`: Apply a shadow behind nodes and groups (default)
* `plain`: No shadows or watercolor
* `watercolor`: Apply a watercolor look to nodes and groups

Here are examples of `styleMode` being applied.

![styleMode shadow, plain and watercolor applied to the same flow chart.](/assets/ef37099-image.png)

Here are syntax examples of `styleMode` being applied at the diagram level and at the node level:

```eraser
// diagram level application
styleMode plain

// node level application
Server [color: green, styleMode: plain]

```

## `typeface`

Typeface gives you the ability to apply different typeface styles for text.

* `rough`: A handwriting font
* `clean`: A clean sans serif font
* `mono`: A monospaced font

Here are examples of `typeface` being applied.

![typeface rough, clean and mono applied to the same cloud architecture diagram.](/assets/152b6e8-image.png)

Here are syntax examples of `typeface` being applied at the diagram level and at the node level:

```eraser
// diagram level application
typeface clean

// node level application
Server [color: green, typeface: clean]

```

## `textSize`

Text size sets the size of labels.

* `small`: The default size
* `medium`: Larger labels
* `large`: The largest labels

Here are syntax examples of `textSize` being applied at the diagram level and at the node level:

```eraser
// diagram level application
textSize medium

// node level application
Server [textSize: large]

```

## `wrap`

Wrap sets whether labels wrap to fit. With `wrap off`, labels break only at `\n`. It applies to cloud architecture diagrams and flow charts.

```eraser
// diagram level application
wrap off

// node level application
web-01 [icon: aws-ec2, label: "web-01\n10.0.12.34", wrap: off]

```

The diagram-level line applies to everything defined after it.

## `connectorStyle`

Connector style sets the path of a connection's line. It applies to cloud architecture diagrams and flow charts only.

* `elbow`: Right-angled lines (default)
* `straight`: Straight lines
* `arc`: Curved lines

Here are syntax examples of `connectorStyle` being applied at the diagram level and at the connection level:

```eraser
// diagram level application
connectorStyle straight

// connection level application
A > B: [connectorStyle: arc]

```

The diagram-level line applies to every connection defined after it, so put it at the top. On a connection, the `:` before the `[ ]` is required.

You can also pick it from **Connector style** in the property bar, with the diagram or some of its connections selected.

Some connections are always drawn as elbows: a node connected to itself, a node connected to a group it sits in, and several connections between the same two nodes.

<br />