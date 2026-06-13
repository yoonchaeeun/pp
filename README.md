# README.MD

# Screenshot Note Builder

A personal productivity tool that converts OCR text and personal notes into concise summary notes.

---

## Purpose

When reading stock reports, AI articles, YouTube content, PDFs, or web pages, users often save screenshots but later forget why they saved them.

Screenshot Note Builder helps users turn screenshots and personal notes into reusable summary notes.

---

## Features

### Category Selection

Supported categories:

* Stock
* AI Column

### OCR Text Input

Paste OCR text extracted from screenshots.

### User Memo Input

Add personal thoughts, observations, and notes.

### AI Summary

Generate:

* One-line Summary
* Key Points
* Lessons Learned

### Result Copy

Copy generated results for reuse.

---

## Workflow

```text
Category Selection

↓

OCR Text

↓

User Memo

↓

Summarize

↓

One-line Summary
Key Points
Lessons Learned
```

---

## Example

### Input

Category

```text
Stock
```

OCR Text

```text
NVIDIA shares gained 5% after strong earnings results.
```

User Memo

```text
AI demand continues to increase.
```

### Output

One-line Summary

```text
NVIDIA continues to benefit from strong AI demand.
```

Key Points

```text
- NVIDIA reported strong earnings.
- Shares gained 5%.
- AI infrastructure demand remains strong.
```

Lessons Learned

```text
- Follow companies that benefit from long-term AI trends.
- Strong earnings often support price momentum.
```

---

## Project Structure

```text
src/

├── app.js

├── components/
│   ├── InputPanel.js
│   └── ResultPanel.js

├── services/
│   ├── ocrService.js
│   └── summarizeService.js

├── mock/
│   └── mockSummary.js

├── utils/
│   ├── textCleaner.js
│   ├── markdownBuilder.js
│   └── storage.js
```

---

## Technology Stack

Frontend

```text
HTML
CSS
JavaScript
```

OCR

```text
Tesseract.js
```

Summary API

```text
POST /api/summarize
```

---

## Development Mode

Mock mode is enabled by default.

```js
const USE_MOCK = true;
```

To connect a real backend:

```js
const USE_MOCK = false;
```

---

## Current Scope (V1)

Included:

* Stock Category
* AI Column Category
* OCR Text Input
* User Memo Input
* Mock Summary
* One-line Summary
* Key Points
* Lessons Learned
* Loading State
* Error State

Not Included:

* Authentication
* Database
* Sharing
* Search
* Tags
* Dashboard
* Team Collaboration

---

## Goal

Transform:

```text
OCR Text
+
User Memo
```

into:

```text
One-line Summary
Key Points
Lessons Learned
```

quickly and simply on a single screen.
