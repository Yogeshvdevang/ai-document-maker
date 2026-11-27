# Rig Studio

Double-click **Start Rig Studio.cmd**. Node.js 20 or later is required (already available on this computer). Keep the server window open while editing. Open http://127.0.0.1:4317 if the browser opens before the server is ready.

All eight documents and every original image are included. Select a document on the left, edit directly, or use the assistant on the right. AI Settings accepts an OpenAI API key; it stays only in server memory. Alternatively set OPENAI_API_KEY before starting. AI generation sends the current document text and image filenames to OpenAI, not image pixels. Model is configurable. Review the current and proposed document side by side, then accept or reject. Selected-passage mode sends a selection instruction with the full document; review the result because a model may change other content.

Edits save automatically to saved-project.json; the previous save is previous-save.json. document-data.json remains the original imported project. Backup downloads the entire project including images. HTML export embeds the current document's images. Print / PDF uses the browser's print dialog. Original source files are preserved for reference; visual edits do not rewrite LaTeX.

The original ZIP is in original/ alongside its extracted contents. AI is unavailable until you supply a working API key; there is no simulated AI fallback. API usage is billed separately by OpenAI. The integration uses the official Responses API: https://developers.openai.com/api/reference/resources/responses/methods/create
