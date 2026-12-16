============================================================
# PAGE: Creating a map
SOURCE_URL: https://docs.eraser.io/creating-a-map
ORIGINAL_FILE: creating-a-map.md
============================================================

# Creating a map

Click **New file** on the dashboard (`^ N`) and choose **Map**.

<Figure src="/assets/maps-new-file.png" alt="The New file dialog, offering a Canvas or a Map" width="640px" border />

## Starting an empty map

A new map opens **Eraser AI** next to the **Start your map** cards. Describe the map you want, or pick a card:

* **A model** – adds it to the map and fills in the prompt to map it.
* **Add a data source** – when your team has no models yet. See [Data sources](/data-sources).
* **See examples** – on the Free plan.
* **Start from scratch** – a few questions, below.

## Start from scratch

Eraser AI asks a few questions, starting with **What do you want to map?** Then it asks what to build it from: pasted text, an uploaded file, your team's models, a new data source, or a description.

When it knows enough, Eraser AI plans the map. **Skip** passes on a question, and **Quit** (`Esc`) leaves your answers in the Eraser AI prompt box.

<Figure src="/assets/maps-start-question.png" alt="The first start question, What do you want to map?, with six kinds of map to choose from" width="640px" border />

## The plan

Eraser AI proposes the map as a plan, with a card for each view. Change it with **Edit plan** or in the chat, then click **Build all**. A plan you haven't built waits above the prompt box, and a built card opens its view.

<Figure src="/assets/maps-plan.png" alt="Eraser AI's plan for a map: a card for each of three views, with Edit plan and Build all" width="640px" border />

## AI credits

Eraser AI uses one [AI credit](/plans) for each view a request draws or changes, and one for a request that changes only the map. Plans and questions are free. It won't start without credits, and it stops building when they run out.

## Undoing an AI change

Before each request that changes the map, Eraser AI saves a version labeled **Before Eraser AI**. Restore it from [version history](/version-history).

============================================================
# PAGE: Dark mode
SOURCE_URL: https://docs.eraser.io/dark-mode
ORIGINAL_FILE: dark-mode.md
============================================================

# Dark mode

Dark mode in Eraser is a **personal setting**, and not a per file setting. This means that two collaborators can view the same file while one user is on dark mode and the other user is on light mode, according to their personal preference.

It can be adjusted on the [Appearance page](https://app.eraser.io/dashboard/all?settings=appearance).

<Figure src="/assets/3e6d007-image.png" alt="" width="650px" />

============================================================
# PAGE: Deleting files
SOURCE_URL: https://docs.eraser.io/deleting-files
ORIGINAL_FILE: deleting-files.md
============================================================

# Deleting files

In order to prevent accidental deletion of files, Eraser requires that files be first archived before they can be deleted.

## Archiving Files

A file can be archived in one of the 3 following ways:

* Inside a file, click on the 3-dot button in the header, then select "Archive File"
* Inside a file, press `Cmd/Ctrl + Shift + E`
* On the dashboard, click on the 3-dot button on the right end of the file list, then select "Archive File"

<Figure src="/assets/bc07ac1-image.png" alt="The file menu open in the editor, with Archive file highlighted and its Cmd+Shift+E shortcut shown alongside." width="600px" border />

Archived files can be found on the [Archived](https://app.eraser.io/dashboard/archived) page of the dashboard.

To archive a [map](/maps), open **Map Options** and choose **Archive map**. Restoring a map counts it toward your [file limit](/plans) again.

============================================================
# PAGE: Drag-Drop Editing
SOURCE_URL: https://docs.eraser.io/draggable-edits-beta
ORIGINAL_FILE: draggable-edits-beta.md
============================================================

# Drag-Drop Editing

### How to make layout edits on the canvas

1. Click on diagram-as-code. The entire diagram will be selected.
2. Click on a specific node, group, or arrow. The specific element will be selected and a draggable edit banner will appear on the bottom.
3. Move or resize the selected element.

<Figure src="/assets/video/a74a1af-draggable-edits.mp4" alt="Dragging a node on the canvas to change the layout of a generated diagram." border video />

### Resetting diagram layout

Resetting means to revert to Eraser's default diagram-as-code layout engine. This will remove your manual edits to diagram layout. There are two ways for this to happen:

1. **Manual reset**: If you click on the `Reset Layout` button in the bottom banner, the layout will be reset.
2. **Automatic reset**: If you make a significant edit to the code editor, the layout will automatically reset.

============================================================
# PAGE: Export
SOURCE_URL: https://docs.eraser.io/export
ORIGINAL_FILE: export.md
============================================================

# Export

## What can you export?

An Eraser file has two parts – the **canvas** (diagrams) and the **document** (notes) – and you can export either or both. Diagrams export to PNG, SVG, PDF, presentation formats (PowerPoint, Google Slides), and diagram formats (BPMN, Visio, draw\.io); documents export to Markdown or PDF.

## How to export

1. Open the **…** menu in the top-right and choose **Export**, or press **⌘/Ctrl + E**.
2. Pick an **Export area**, a **File type**, and any options.
3. Click **Export**.

To export part of a diagram, select elements first, then use **Export selection** from the diagram toolbar's **…** menu – this is also how you reach the BPMN, Visio, draw\.io, PowerPoint, and Google Slides formats.

## Export area

| Area          | Includes               |
| ------------- | ---------------------- |
| **All**       | Canvas and document    |
| **Canvas**    | The entire canvas      |
| **Selection** | Selected elements only |
| **Document**  | Notes only             |

## Diagram (canvas) formats

| Format                      | Available for                                              |
| --------------------------- | ---------------------------------------------------------- |
| **PNG** / **SVG** / **PDF** | All diagram types / any canvas content                     |
| **BPMN** (`.bpmn`)          | BPMN diagrams only                                         |
| **Visio** (`.vsdx`)         | Cloud Architecture, Flowchart, [Freeform](/freeform-diagrams), and BPMN diagrams |
| **draw\.io** (`.drawio`)    | Any single selected diagram                                |
| **PowerPoint** (`.pptx`)    | Any single selected diagram                                |
| **Google Slides**           | Any single selected diagram                                |

## Image options (PNG/SVG)

- **Quality:** 1x/2x/3x&#x20;
- **Background:** solid/transparent&#x20;
- **Color mode:** light/dark.

## Presentation formats

Select a single diagram, then pick **PowerPoint (.pptx)** or **Google Slides**. Either produces one slide sized to the diagram – shapes, text, and connectors stay editable; icons and artwork come across as images.

**Google Slides** adds a Google authorization step, then creates the deck in your Drive and opens it in a new tab.

Neither builds a multi-slide deck from a document or several diagrams.

## Copy & embed

Instead of downloading, select a diagram and use the toolbar **…** menu:

- **Copy as PNG** (**Shift + Alt + C**) or **Copy as SVG** – paste into another app.
- **Copy Markdown embed** / **Copy HTML embed** – snippets for external docs.
- **Copy link to elements** – a deep link back into Eraser.
- **Copy as XML / JSON** – [freeform diagrams](/freeform-diagram-format) only.

To show an up-to-date, read-only file or diagram inside your own app or site – including to viewers without an Eraser account – use the [embed API](/reference/embedding).

## Document formats

- **Markdown** – a `.md` file.&#x20;
- **PDF** – a formatted PDF. Exporting **All** delivers document and canvas as two PDFs in a ZIP.

## Maps

A [map](/maps) exports as PNG images, a PDF with a page per view, or an interactive HTML page. See [Presenting and sharing maps](/presenting-maps#export).

## Plans

PDF, Visio, draw\.io, PowerPoint, and Google Slides export, 2x/3x image quality, and removing the Eraser watermark require a paid plan.

============================================================
# PAGE: Figure embeds
SOURCE_URL: https://docs.eraser.io/figure-embeds
ORIGINAL_FILE: figure-embeds.md
============================================================

# Figure embeds

Eraser's note editor is unique because it can embed figures created on the canvas.

### Creating a new embed

First, create a figure on the canvas using the figure tool.

<Figure src="/assets/video/5d71bb2-Create_figure.mp4" alt="Creating a figure on the canvas ready to embed in a document." video />

Then copy-paste the figure from the canvas to the note editor.

<Figure src="/assets/video/bf6f5ee-Copy_pasting_figure_embed.mp4" alt="Copying a figure and pasting it into a document as an embed." video />

### Expand and collapse figure embeds

Figure embeds can be either expanded or collapsed. When expanded, they will show a live preview of the figure. When collapsed, they will look like regular links.

<Figure src="/assets/video/233d497-Expand_and_collapse_figure_embeds.mp4" alt="Expanding and collapsing an embedded figure inside a document." video />

### Clicking on the figure link

Clicking on the figure link will pan the canvas to the figure's location. 

<Figure src="/assets/video/1037e0e-Click_on_figure_link.mp4" alt="Clicking a figure link in a document to jump to that figure on the canvas." video />

### Changing the figure link text

Click on the figure icon to open the figure embed modal, then change the figure link text. It will default to the figure's original name on the canvas. After changing, you can reset it back to the original name.

<Figure src="/assets/video/3415e3c-Changing_figure_link_text.mp4" alt="Editing the display text of a figure link in a document." video />

============================================================
# PAGE: Figures
SOURCE_URL: https://docs.eraser.io/figures
ORIGINAL_FILE: figures.md
============================================================

# Figures

Figures are powerful containers for organizing the canvas.

## Creating a blank figure

Select the figure tool (`F`) and drag on the canvas.

<Figure src="/assets/video/f7c7104-Create_blank_figure.mp4" alt="Creating an empty figure on the canvas." video />

## Creating a figure from existing canvas elements

There are two ways to create a figure from existing canvas elements. 

1. Select the **figure tool** and drag around the existing canvas elements 
2. Select the existing canvas elements, open the right-click menu, then select **"Create Figure"**

<Figure src="/assets/video/a0942ac-Create_figure_from_existing_elements.mp4" alt="Selecting existing canvas elements and turning them into a figure." video />

## Naming a figure

Double click on the figure name to edit it.

<Figure src="/assets/video/0fc0292-Naming_a_figure.mp4" alt="Renaming a figure by editing its title." video />

## Adding and removing elements from a figure

There are two ways to add and remove elements from a figure:

1. Drag element into / out of figure to add / remove it.

<Figure src="/assets/video/c43f2df-Adding_elements_to_a_figure.mp4" alt="Dragging an element into a figure, and back out of it." video />

2. Resize figure to add / remove elements from a figure.

<Figure src="/assets/video/df87d43-Adding_elements_to_figure_by_resizing_figure.mp4" alt="Resizing a figure so that it takes in the elements it now covers." video />

## Moving a figure

To move a figure, drag on the figure's name.

<Figure src="/assets/video/d977c5c-Moving_a_figure.mp4" alt="Dragging a figure, with its contents moving along with it." video />

## Embedding a figure into the note editor

Embed a live figure into the note editor by copy pasting it into the note editor ([learn more here](/figure-embeds)).

============================================================
# PAGE: Folders
SOURCE_URL: https://docs.eraser.io/folders
ORIGINAL_FILE: folders.md
============================================================

# Folders

Folders are useful for creating hierarchy and organization of your files. Here are a few things to know:

* Folders can contain files and sub-folders (maximum 2-level nesting)
* All folders are visible to all team members
* [Private files](/private-files) cannot be in a folder

## Creating a folder

On the dashboard, click on the "+" button next to "Folders" in the sidebar.

<Figure src="/assets/video/949f858-Create_a_folder.mp4" alt="Creating a folder from the dashboard." border video />

## Moving a file into a folder

There are two ways to move a file into a folder. 

1. On the dashboard, drag-drop the file into the folder in the sidebar (see video)
2. Click on the 3-dot menu of the file, and select "Move File"

<Figure video src="/assets/video/dc3707a-move-file-into-folder.mp4" alt="Dragging a file into a folder in the dashboard sidebar." border />

The same works for moving a folder into another folder.

## Deleting a folder

To delete a folder, open the folder on the dashboard, click on the chevron (▾) next to the folder name and select "Deleting Folder". Deleting the folder will archive all of the files in the folder.

![](/assets/26ab984-image.png)

============================================================
# PAGE: Headers
SOURCE_URL: https://docs.eraser.io/headers
ORIGINAL_FILE: headers.md
============================================================

# Headers

Eraser supports H1, H2, H3 headers on the Document.

### Creating a header

Headers can be created in one of 3 ways:

* Markdown syntax: `#` + space (for a H1 header)
* Formatting bar: Click on "Typography" in the bottom formatting bar
* Keyboard shortcut: `⌘ ⌥ 1` for Mac, `Ctrl Alt 1` for Windows

### Header links

Each header has a unique link. You can copy it by clicking on "Copy Link" in the formatting bar. Clicking on it will scroll the Document to that location.

<Figure src="/assets/a4f25fe-image.png" alt="" width="400px" />

### Table of contents

A table of contents is automatically generated based on headers in the document. The table of contents can be opened by clicking on the button in the upper right of the Document.

<Figure src="/assets/d637847-image.png" alt="" width="350px" />

============================================================
# PAGE: Icons
SOURCE_URL: https://docs.eraser.io/icons
ORIGINAL_FILE: icons.md
============================================================

# Icons

Eraser ships icons for the major cloud providers, common technologies and general-purpose shapes. They can be used on any node via the `icon` property.

<IconGallery />

============================================================
# PAGE: Import
SOURCE_URL: https://docs.eraser.io/import
ORIGINAL_FILE: import.md
============================================================

# Import

## What can you import?

Drop or paste images, Markdown, or existing Eraser content directly into a file – embedded as-is, no AI. What's supported depends on where you drop or paste.

_Note: To turn a file into an editable diagram instead of embedding it, use&#x20;_[_File-to-diagram._](/file-to-diagram)

## On the canvas

- **Images** – PNG, JPEG, GIF, SVG, embedded as an image. (For WebP, use File-to-diagram.)
- **draw\.io** (`.drawio`) – converted to an editable diagram.
- **Eraser content** – diagrams or elements copied from another Eraser file, inserted directly.

## In a document

- **Images** – a broad range of types (PNG, JPEG, GIF, SVG, WebP, and more).
- **Markdown** – converted to formatted content (headings, lists, bold, links).
- **Rich text / HTML** – pasted with formatting preserved.

<br />

============================================================
# PAGE: Insert menu
SOURCE_URL: https://docs.eraser.io/insert-menu
ORIGINAL_FILE: insert-menu.md
============================================================

# Insert menu

The insert menu unlocks powerful canvas features.

### Using the `/` command

The `/` command is the fastest way to access the insert menu. A basic flow looks like this:

* Press `/` to open the insert menu
* Type what you're looking for (e.g. `ec2`)
* Press `return` to select

<Figure src="/assets/video/172f2a6-Slash_key_to_open_insert_menu.mp4" alt="Pressing the slash key to open the insert menu, typing to filter it, and inserting the result." video />

### What's in the insert menu?

The insert menu contains the following:

* **Figure**: Containers to organize the canvas
* **Diagram-as-code**: Create beautiful diagrams using a simple DSL, or a [freeform diagram](/freeform-diagrams) you draw yourself
* **Shape**: Advanced shapes like cylinders, diamonds, and more
* **Icon**: Simple icons, tech logos, and cloud icons ([full list here](/icons))
* **Code Block**: Syntax highlighted code block
* **Image**: Upload an image from your computer
* **Device Frame**: Various device frames for wireframing

![The insert menu open, listing figures, diagram-as-code, shapes, icons, code blocks, images and device frames.](/assets/ee369a8-Insert_Menu.png)

============================================================
# PAGE: Views, filters and flows
SOURCE_URL: https://docs.eraser.io/map-views
ORIGINAL_FILE: map-views.md
============================================================

# Views, filters and flows

## Views

The **Views** sidebar lists a map's views. Add one with **New view**, and use a view's **⋯** menu to rename, duplicate, copy a link to, export to HTML or delete it.

Select a box and use **Add link** to link it to another view, so people can click from the big picture into a system. The sidebar nests each view under the view that links to it.

## Changing a map with Eraser AI

Open **Eraser AI** and ask for what you want: a new view, a deeper view of one system, a different grouping, filters or a flow. Each change uses [AI credits](/creating-a-map#ai-credits). You can also edit boxes and lines by hand, as on a canvas.

## Models and records

**Models** (`Ctrl 1`) lists the models on the map and adds others. Select a box to give it a record from one of them; in Present, clicking the box opens that record.

## Filters

**Filters** (`Ctrl 3`) picks which fields of a view's records to filter by, such as wave or owner. They show along the bottom of the view: check values there, and boxes that don't match fade. Each view keeps its own filters, and a value you check carries over to the next view with the same field.

<Figure src="/assets/maps-filters.png" alt="A map view filtered to Wave 1: the Wave filter open at the bottom, and boxes from other waves faded" width="560px" border />

## Flows

A flow walks through a view step by step – a request, a deployment, an incident. Ask Eraser AI to add one. Play it from **Flows** (`Ctrl 2`), or in Present from the button under the view's title, and step through it with the flow bar.

<Figure src="/assets/maps-flow.png" alt="A flow playing in Present: numbered steps along its path, the current step's note, and the flow bar" width="620px" border />

## Shortcuts

**New view**, **Models**, **Flows** and **Filters** are all in Command K (`⌘ K` / `Ctrl K`). In Chrome on Windows and Linux, `Ctrl 1`–`3` switch tabs, so use Command K there.

============================================================
# PAGE: Maps
SOURCE_URL: https://docs.eraser.io/maps
ORIGINAL_FILE: maps.md
============================================================

# Maps

A map is a file of navigable views of your architecture, built by Eraser AI from your cloud, code, CMDB and spreadsheets. Start at the big picture and click into any system to go a level deeper.

<Figure src="/assets/maps-editor.png" alt="A map in Eraser: the Views sidebar on the left and a view of the architecture on the canvas" border />

## Map files and canvas files

**New file** asks which kind to make:

* **Canvas** – a document and a diagram canvas side by side.
* **Map** – views of one architecture, drawn from your team's [models](/models).

Both count toward your plan's [file limit](/plans).

## What's in a map

* **Views** – each shows one part of the architecture. A box can link to a deeper view.
* **Records** – a box can stand for a record in a model, and opens it.
* **Filters** – narrow a view by the fields of its records.
* **Flows** – step-by-step walkthroughs of a view, such as a request or a deployment.

See [Views, filters and flows](/map-views), and the [map gallery](https://www.eraser.io/examples) for examples.

## Edit and Present

People who can edit a map open it in **Edit**. **Present** is for reading it: click into systems, play flows and open records. See [Presenting and sharing maps](/presenting-maps).

============================================================
# PAGE: Presenting and sharing maps
SOURCE_URL: https://docs.eraser.io/presenting-maps
ORIGINAL_FILE: presenting-maps.md
============================================================

# Presenting and sharing maps

## Present

Switch between **Edit** and **Present** in the middle of the header. Present hides the editing tools and Eraser AI: click a box to go into its view, play a flow, or open the record behind a box.

<Figure src="/assets/maps-present.png" alt="A map in Present mode, with a record open beside the view" border />

People who can edit a map open it in Edit. Everyone else – viewers, guests and anyone with a link – opens it in Present. Guests and people with a link see the records on the map, but not the models behind them.

## Sharing

**Share map** has the same settings as a canvas file – see [Sharing a file](/sharing-a-file). To share one view, choose **Copy link** in its **⋯** menu; the map opens on that view.

Several people can edit a map at once, and viewers see changes as they happen. Undo only undoes your own changes.

## Export

Open **Map Options** (the **⋯** beside the title) and choose **Export**. Export **This view** or **All views** as:

* **Image** – a PNG per view, in a ZIP when there are several
* **PDF** – a page per view
* **HTML (interactive map)** – the map as a page anyone can open in a browser

PDF, 2x and 3x images, and removing the Eraser watermark need a paid plan, as for [canvas files](/export). HTML export is on every plan.

============================================================
# PAGE: Private files
SOURCE_URL: https://docs.eraser.io/private-files
ORIGINAL_FILE: private-files.md
============================================================

# Private files

## What is a private file?

**Private files** are not visible to other team members. They are useful for any files that contain sensitive information or are not ready to be shared broadly yet. 

Here are a few things to know:

* Private files are not visible to team members
* You can invite specific collaborators to private files
* Private files cannot be added to folders
* Only the creator of the file can set / un-set a file as private

## Creating a private file

To create a private file, go to **Private Files** (`P`) on the dashboard, then click on **New Private File** (`^⇧N`).

<Figure src="/assets/14c1b0c-CleanShot_2024-06-24_at_17.59.072x.png" alt="" border />

<br />

[Making private files](https://www.youtube.com/watch?v=lFYjmwLuLnQ)

<br />

## Changing an existing file to a private file

After opening a file, click on the **Share** button. Click on the first Setting and change the file from **Team File** to **Private File**. Note that only the file creator can change file visibility.

<Figure src="/assets/c37efc5-CleanShot_2024-06-24_at_17.57.502x.png" alt="" border />

<br />

## Sharing a private file

There are two ways to share a private file to other users. From the "**Share**" modal, you can:

* Add a **Collaborator** by sending an invite email.
* Toggle on **Share to Web** and share the link to other users. Note that private files can still be shared to the web via a public link. They will just not be visible from other team members' dashboards.

============================================================
# PAGE: Quickstart
SOURCE_URL: https://docs.eraser.io/quickstart
ORIGINAL_FILE: quickstart.md
============================================================

# Quickstart

Generate your first diagram with AI, then make it yours. About five minutes.

[Sign up](https://app.eraser.io/auth/sign-up?ref=docs) if you have not already,
and create a file from the [dashboard](https://app.eraser.io/dashboard/all)
(`^ N`) – choose **Canvas**.

## 1. Generate a diagram from a prompt

In the canvas, press `/` to open the insert menu, choose **Diagram as Code** then
**AI Diagram** – or press `⌘J` / `Ctrl+J` to go straight there.

Describe the system in plain language. Something like:

```
A web app behind an API gateway, with a Lambda writing to a Postgres
database and publishing events to a queue that three workers consume.
```

Click **Generate**. You do not have to pick a diagram type – Eraser chooses the
one that fits, though you can override it. More in [AI diagrams](/ai-diagrams).

## 2. Refine it

The output is [diagram-as-code](/diagram-as-code), so you can edit the text
directly and the canvas updates as you type. Add a node, rename one, or attach an
[icon](/icons):

```
Analytics [icon: aws-redshift]
```

You can also keep prompting to change the diagram, or drag things on the canvas –
layout stays clean either way.

## 3. Start from something real

Rather than a prompt, point Eraser at what you already have:

- an [existing image](/image-import) of a diagram, including a photo of a
  whiteboard
- a [file](/file-to-diagram) such as Terraform or a database schema
- a [Git repository](/connecting-git-repositories), to generate
  [codebase diagrams](/codebase-diagrams) that [Eraserbot](/eraserbot) keeps
  current as the code changes

## 4. Make output consistent

Generic diagrams are the usual problem with AI. [Templates](/templates),
[references](/references), [rules](/rules) and [custom styles](/custom-styles)
ground generation in your own architecture and conventions.

## Next

[Create a map](/creating-a-map) of your architecture from your team's data,
connect the [MCP server](/mcp) so coding agents can create and update diagrams
directly, or read [what is Eraser?](/what-is-eraser) for the wider picture.

============================================================
# PAGE: References
SOURCE_URL: https://docs.eraser.io/references
ORIGINAL_FILE: references.md
============================================================

# References

References are existing materials the AI **reads** for context before it generates. A reference is a real Eraser file – it can contain a diagram, a document, or both. Unlike a template, a reference isn't filled out or copied; it's background knowledge the AI consults so its output reflects how your team actually does things.

<Figure src="/assets/abb53de37c5c45d169313bd9e798e09748189fcb0442fb1e05164aaf365e8b78-image.png" alt="" width="450px" border />

Use references to ground generation in your real environment and standards, for example:

* **Tech stack** – a document or diagram describing the services, languages, and infrastructure you use.
* **Reference patterns** – canonical diagrams the AI should imitate (e.g. "this is how we draw our event pipelines").
* **Guidelines** – written conventions for naming, structure, or terminology.
* **Policies** – security, compliance, or architectural rules captured as a document.

The richer your references, the more your generated output will resemble work your team has already produced.

## Who can manage references

* **Team admins** add a reference to (or remove it from) a preset.

## Managing references

References appear in the **References** tab of a preset. Each row shows the file name, who last published it, when, and its **publish status**.

### Add a reference

1. Author an Eraser file containing the diagram and/or document you want the AI to learn from.
2. **Publish** it (see below) so a version exists for the AI to read.
3. In the preset's **References** tab, add the file as a reference.

You can also create a brand-new reference file directly from the References tab.

### Edit a reference

Open the underlying Eraser file and edit it like any other file. Your edits are **not** used by the AI until you publish again – see the warning below.

### Remove a reference

Removing a reference from the **References** tab unlinks it from the preset. The underlying Eraser file is not deleted and remains available to your team.

## Publishing references

<Callout kind="warning" title="Publish before use">
The AI reads the **published version** of a reference, not your latest in-progress edits. A reference you add but never publish will not be consulted. After you edit a published reference, you must **publish again** for the changes to take effect.
</Callout>

Each reference shows one of three publish states:

| Status              | Meaning                                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Never published** | The file has no published version yet – the AI cannot read it.                                                    |
| **Pending review**  | The file was edited after its last publish – the AI still reads the older published version until you re-publish. |
| **Published**       | The published version matches the current file – the AI reads the latest content.                                 |

When you publish a new version, every preset that links the reference is automatically updated to point at it.

## How references are used in generation

<Figure src="/assets/ebc11ee7ebb1bed3b466a81fd63c57f201bd44057641085d4a7fa3f342c9db55-image.png" alt="" border />

When you generate with a preset, Eraser looks at your request and **selects the most relevant references** from the preset – it doesn't dump all of them into every generation. The selected references are provided to the AI as examples and context to learn from, so the output matches your established patterns and information. If a reference isn't relevant to a given request, it simply isn't used that time.

## Citations

When a generation uses this reference, Eraser cites it as a source, making it clear which materials informed the result.

============================================================
# PAGE: Rules
SOURCE_URL: https://docs.eraser.io/rules
ORIGINAL_FILE: rules.md
============================================================

# Rules

Rules are short, plain-language statements that the AI **must follow** when generating diagrams and documents. They are the simplest part of a preset: each rule is a single instruction, written the way you'd tell a teammate.

Use rules to lock in the conventions that should always hold, for example:

* **Naming** – "Node names should use Title Case and avoid abbreviations (write 'Authentication Service', not 'Auth Svc')."
* **Styling** – "Use rounded rectangles for services and cylinders for databases."
* **Layout** – "Lay flows out left-to-right, not top-to-bottom."
* **Branding** – "Use our brand blue (#1E63F0) for primary nodes."
* **Policies** – "Never include real customer names in example data."

Rules are most effective when each one expresses a single, unambiguous requirement. Prefer several focused rules over one long paragraph.

<Figure src="/assets/4be0ed1912833e47a13aa08a58164cc7d26a403a81280f6a78ba8fc1a0726b1a-image.png" alt="" border />

## Who can manage rules

* **Any team member** can see the rules in a preset and benefit from them during generation.
* **Team admins** can add, edit, and delete rules.

## Managing rules

Rules live in the **Rules** tab of a preset. Each rule records who created it and when it was last updated.

### Add a rule

1. Open the preset and go to the **Rules** tab.
2. Add a new rule and type the statement.
3. Save. The rule applies to every future generation that uses this preset.

### Edit a rule

Edit the text of an existing rule in place. The update applies on the next generation – there is no separate publish step for rules.

### Delete a rule

Remove a rule from the **Rules** tab. It will no longer be applied.

## How rules are used in generation

<Figure src="/assets/ebc11ee7ebb1bed3b466a81fd63c57f201bd44057641085d4a7fa3f342c9db55-image.png" alt="" border />

When you generate with a preset, **all** of its rules are passed to the AI as guidelines that constrain the output – they aren't filtered or selected. The AI applies them alongside the relevant template and references that were chosen for your request.

Because every rule is always applied, keep the list focused. Rules that contradict each other or the user's prompt can produce inconsistent results, so review the set periodically and remove anything stale.

## Citations

After a diagram is generated, Eraser shows **which rules it actually applied**, so the output is auditable. In the AI chat, the diagram displays a citation chip (e.g. "3 rules"); clicking it opens a **Rules Applied** view split into two sections:

* **Applied Rules** – rules the AI actively used, each with a short summary and a one-line explanation of how it was applied.
* **Policy Violations** – cases where a rule overrode or blocked your request, with an explanation of why.

Only rules the AI genuinely enforced are cited, and each links back to its source rule in the preset.

============================================================
# PAGE: Tables
SOURCE_URL: https://docs.eraser.io/tables
ORIGINAL_FILE: tables.md
============================================================

# Tables

## Creating a table

There are 2 ways to create a table in Eraser:

### 1. Using the insert menu

On the bottom formatting bar, click on insert (the "+" button), then select **Table**.

<Figure src="/assets/2a27abd-image.png" alt="" width="350px" />

### 2. Using the keyboard shortcut

Press `Cmd+Opt+T` on Mac or `Ctrl+Alt+T` on Windows.

## Adding rows or columns

There are 3 ways to add a row or column:

### 1. Using the "+" button

When you hover your mouse over the left end of the table, a "+" button will appear to add a row. You can similarly hover over the top end of the table to add a column.

<Figure src="/assets/7c9a24c-image.png" alt="" width="600px" />

### 2. Using the right-click menu

Right-click on a cell to open menu, then select "Row", then "Add a row after/before".

<Figure src="/assets/92d4d34-image.png" alt="" width="600px" />

### 3. Using the keyboard shortcut

Press `Cmd + Shift + +` on Mac or `Ctrl + Shift + +` on Windows to add a row after the current cursor position.

Press `Cmd + Shift + Option + +` on Mac or `Ctrl + Shift + Alt + +` on Windows to add a column after the current cursor position.

============================================================
# PAGE: Templates
SOURCE_URL: https://docs.eraser.io/templates
ORIGINAL_FILE: templates.md
============================================================

# Templates

Templates are starting structures that the AI **fills out**. A template is a real Eraser file – it can contain a diagram (a template diagram), a document (such as an SOP), or both. When a template is applied during generation, the AI uses it as the scaffold and completes it for the specific request, keeping the structure, sections, and conventions you've already laid out.

![](/assets/85a3f5359eb479b315a246189736b95e5a82d9d7e71c43a02ffd1182b6a0bdea-image.png)

Use templates when you want output to follow a consistent shape, for example:

* A **standard architecture diagram** layout that every new service diagram should match.
* An **SOP document** with fixed sections (Purpose, Steps, Rollback, Owners) that the AI fills in.
* A **design doc skeleton** the AI populates from a prompt.

Because a template is a normal Eraser file, you author it with the full editor – diagrams, notes, and formatting – rather than a limited form.

## Who can manage templates

* **Team admins** add a template to (or remove it from) a preset.

## Managing templates

Templates appear in the **Templates** tab of a preset. Each row shows the file name, who last published it, when, and its **publish status**.

### Add a template

1. Author an Eraser file with the diagram and/or document structure you want.
2. **Publish** it (see below) so a version exists for the AI to use.
3. In the preset's **Templates** tab, add the file as a template.

You can also create a brand-new template file directly from the Templates tab.

### Edit a template

Open the underlying Eraser file and edit it like any other file. Your edits are **not** used by the AI until you publish again – see the warning below.

### Remove a template

Removing a template from the **Templates** tab unlinks it from the preset. The underlying Eraser file is not deleted and remains available to your team.

## Publishing templates

<Callout kind="warning" title="Publish before use">
The AI uses the **published version** of a template, not your latest in-progress edits. A template you add but never publish will not be applied. After you edit a published template, you must **publish again** for the changes to take effect.
</Callout>

Each template shows one of three publish states:

| Status              | Meaning                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Never published** | The file has no published version yet – the AI cannot use it.                                                    |
| **Pending review**  | The file was edited after its last publish – the AI still uses the older published version until you re-publish. |
| **Published**       | The published version matches the current file – the AI uses the latest content.                                 |

## How templates are used in generation

<Figure src="/assets/ebc11ee7ebb1bed3b466a81fd63c57f201bd44057641085d4a7fa3f342c9db55-image.png" alt="" border />

When you generate with a preset, Eraser determines whether a template applies to your request. You can also explicitly choose a specific template for the generation. The AI then produces output that conforms to the selected template's structure, so results stay consistent with your standard. If no template is selected (or none is published), the AI generates without a scaffold.

### In the API and MCP

With the [MCP server](/mcp) or the [API](/ai-presets#using-a-preset-in-the-api-and-mcp), pass a `presetId` and name the template in your prompt – Eraser picks it from the preset. To force a specific template, also pass its `templateId`; it must belong to that preset. Responses include a `template` field showing which template was applied.

## Citations

When a generation uses this template, Eraser cites it as a source, making it clear which scaffold the work was built from.

============================================================
# PAGE: Uploading files
SOURCE_URL: https://docs.eraser.io/uploading-files
ORIGINAL_FILE: uploading-files.md
============================================================

# Uploading files

Upload an inventory, an application portfolio or a CMDB export as a file, and Eraser builds a [model](/models) from it – no connection needed.

## Uploading

1. Open **Settings → [Data Sources](https://app.eraser.io/dashboard/all?settings=dataSources)** and choose **File upload** (under **Add connection** once you have a data source).
2. Pick a format – JSON, CSV, Excel, YAML or XML – and the file, up to 10 MB. CSV takes up to 20 files, one per kind of thing, read together as one model.
3. The Models page opens, and a notification shows progress.

<Figure src="/assets/uploading-files-formats.png" alt="The Upload a file form in Data Sources: five formats, an example file and an AI prompt" width="640px" border />

Each format has an example file to start from, and an **AI prompt** that turns your notes or an export into a file Eraser can read.

## How a file is read

Each table or list becomes a record type, and each row or item a record. Fields that name other records – ids, foreign keys, source and target columns – become links between them. Secrets are left out.

## Replacing a file

Use **Replace upload** on the data source, with a file in the same format, to update the model. Records keep their identity by id, and records left out of the new file are removed. A file with a record missing its id is refused, so give every record a stable id.

Only team admins can upload. A file counts as one data source toward your [plan's limit](/plans), and its model toward the record limit.

============================================================
# PAGE: Version history
SOURCE_URL: https://docs.eraser.io/version-history
ORIGINAL_FILE: version-history.md
============================================================

# Version history

In an Eraser file, a version is created after 30 minutes of inactivity following edits, or when you [save one](#save-a-version).

Free Plan teams have access to 7 days of version history; paid plan teams have 90 days.

### Opening version history

1. Click on the 3-dot menu in the header next to the file name
2. Click on version history

<Figure src="/assets/1816398-image.png" alt="" border />

### Save a version

Open version history and click **Save version** under **Current version**.

### Restore or duplicate

Click on an older version in the right sidebar to preview a previous version. You'll have the option to:

* Restore: Restore the file to an older version. The current state of the file will be committed as another version.
* Duplicate: Duplicate the older version as a new file and leave the current file as is.

<Figure src="/assets/c602308-image.png" alt="" border />

### Maps

[Maps](/maps) have version history too, under **Map Options → Version History**. Before each request that changes a map, Eraser AI saves a version labeled **Before Eraser AI**.

============================================================
# PAGE: What is Eraser?
SOURCE_URL: https://docs.eraser.io/what-is-eraser
ORIGINAL_FILE: what-is-eraser.md
============================================================

# What is Eraser?

Eraser creates **production-ready diagrams in seconds using AI**. Describe a
system in plain language, point it at a codebase, or drop in a file you already
have, and Eraser returns an editable technical diagram – architecture, sequence,
flow chart, ERD or BPMN.

## Create diagrams with AI

Generate from a [prompt](/ai-diagrams), an [existing image](/image-import), or a
[file](/file-to-diagram) such as Terraform or a database schema. Refine the
result by chatting with it, or edit it directly in the visual editor.

Layout is handled for you, so diagrams come back clean rather than needing to be
tidied up by hand. Everything is also [diagram-as-code](/diagram-as-code), which
means anything AI produces can be read, diffed and edited as text.

## Map your architecture

[Maps](/maps) turn your [data sources](/data-sources) into navigable views of
your architecture. Eraser AI plans and builds them; people click from the big
picture into any system and walk through flows.

## Consistent diagrams every time

Generic output is the usual problem with AI diagramming.
[Templates](/templates), [references](/references), [rules](/rules) and
[custom styles](/custom-styles) ground generation in your own architecture and
conventions, so results stay on-brand and match how your systems actually work.

## Work where your systems live

Connect a [Git repository](/connecting-git-repositories) to generate
[codebase diagrams](/codebase-diagrams), and let [Eraserbot](/eraserbot) keep
them current as the code changes. Diagrams sit alongside
[markdown documents](/description-generation) in the same file.

## Agent-ready

The [MCP server](/mcp) and [agent integrations](/using-ai-agent-integrations)
give coding agents full read and write access to diagrams, so a diagram stays in
step with the work an agent is already doing.

Ready to start? Try the [quickstart](/quickstart).

============================================================
# PAGE: Wikilinks
SOURCE_URL: https://docs.eraser.io/wikilink
ORIGINAL_FILE: wikilink.md
============================================================

# Wikilinks

## What is a wikilink?

A wikilink is an internal link to one of the following in Eraser:

* A file
* A canvas figure
* A document header

Clicking on a wikilink will open that file or pan your viewport to that figure or header.

<Figure src="/assets/94c5be0-image.png" alt="" width="550px" border />

## How to create a wikilink

1. In the document or in a text element on the canvas, type `+` to open the wikilink selection dropdown
   1. Note the `+` has to be the first character of a new line or preceded by a space
2. Search for the name of the file, figure, or header that you want to link to
   1. Note only figures and headers in the same file will appear in the search results. However, you can paste in links of figures or headers from other files manually to link to figures and headers in other files.
3. Make a selection using your mouse or `return` key after navigating options via `↑ / ↓`  arrow keys.

<Figure src="/assets/video/db4408d-create-a-wikilink.mp4" alt="Creating a wikilink in a document and following it to the linked file." width="650px" border video />