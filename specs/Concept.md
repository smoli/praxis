# Context

The LLM-Wiki proposal by Kaparthy (https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) proposes a way of
personal knowledge management, that acts on Markdown-pages that are, e.g. managed by Obsidian. The Folder structure,
index files, etc. are then the way for the LLM to manage it's context, so it can answer the users questions, ingest
new information, etc.

While it works fine, I myself see some chances for improvement. In this concept, I want to explore these improvements.

# Idea

I want to create a dedicated app, that at the heart still follows the LLM-Wiki approach but makes several improvements
over how ingestions and organisation works.

* The main carrier for ingested information are still markdown files
* The Ingestions provides several, determinnistic ways to extract the information from various file-types
* The ingested information is split up into atomic information pieces that are stored in a vector db as embeddings with metadata and source data
* The ingested information as a whole is stored as embeddings in the vector db using chunk and overlap
* During Ingestion other information can be derived, like open questions, todos, decisions, ...
* The application itself provides a harness for the LLM to work with this informion. For this it provides various tools
* The application creates the summaries. 
* The application provides a three column layout with (left to right), project-tree showing the file structure created, Content view displaying one piece of content, Chat-view providing access to an LLM chat.


# Tech-Stack

I think of an Electron app. LLM-Integration is done by calling a CLI agent like claude. For tooling the app needs to provide a thinn MCP-server. I really with the vector-DB to be local, even embedded into the app (sqlite with a vector extension).
