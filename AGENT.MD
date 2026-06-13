# AGENT.MD

# Screenshot Note Builder

## Core Rules

1. Code must be written in English only.
2. UI text may be written in Korean.
3. AI responses must use JSON format.
4. Frontend and AI service logic must be separated.
5. Keep the application simple and focused on personal productivity.

---

## Project Overview

Screenshot Note Builder is a personal productivity tool.

The purpose of this application is to help users organize screenshots, OCR text, and personal notes into concise summary notes.

This is not a knowledge management platform, RAG system, or collaboration tool.

The application is designed for personal use only.

---

## Main Workflow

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

## Supported Categories

### Stock

Focus on:

* Trend
* Support and resistance
* Volume
* Risk
* Investment insights

### AI Column

Focus on:

* Main argument
* Technology trends
* Industry impact
* Productivity improvements
* Personal takeaways

---

## Output Format

Every summary must contain:

### One-line Summary

A single sentence summary.

### Key Points

Important information in bullet format.

### Lessons Learned

Useful insights, takeaways, or practical applications.

---

## Architecture Rules

### Frontend

Frontend components are responsible only for:

* Rendering UI
* Handling user interaction
* Displaying results
* Managing loading and error states

Frontend components must not:

* Call AI APIs directly
* Contain OCR processing logic
* Contain summarization logic

### Services

All business logic must be separated into services.

Examples:

```text
ocrService.js
summarizeService.js
storageService.js
```

### API

All AI communication must go through:

```text
summarizeService.js
```

Target endpoint:

```text
POST /api/summarize
```

---

## Development Standards

### Language Policy

All source code must be written in English.

This includes:

* File names
* Folder names
* Variables
* Functions
* Classes
* Constants
* Components
* API endpoints
* JSON properties

### Comment Policy

Comments must be written in English.

### UI Language Policy

User-facing text may be Korean.

Examples:

```html
<button>요약 만들기</button>
```

```js
showError("OCR 텍스트를 입력해주세요.");
```

### Encoding Policy

All files must use:

```text
UTF-8
```

without BOM.

Required for:

```text
.html
.css
.js
.json
.md
```

### Naming Convention

Use camelCase.

```js
userMemo
ocrText
summaryResult
generateSummary
```

Use PascalCase for components.

```js
InputPanel
ResultPanel
SummaryCard
```

Use UPPER_SNAKE_CASE for constants.

```js
USE_MOCK
MAX_TEXT_LENGTH
API_ENDPOINT
```

---

## AI Response Rules

All AI responses must use JSON.

Example:

```json
{
  "oneLineSummary": "",
  "keyPoints": [],
  "lessons": []
}
```

JSON property names must always be English.

---

## UI Structure

### Input Panel

Contains:

* Category Selector
* OCR Text Input
* User Memo Input
* Summarize Button
* Reset Button

### Result Panel

Contains:

* One-line Summary
* Key Points
* Lessons Learned
* Copy Button
* Save Button

---

## Validation Rules

Do not summarize if:

```text
ocrText is empty
and
userMemo is empty
```

Show:

```text
OCR 텍스트 또는 사용자 메모를 입력해주세요.
```

Do not summarize if category is not selected.

Show:

```text
주식 또는 AI 칼럼을 선택해주세요.
```

---

## Loading State

Show loading UI while summarization is running.

Example:

```text
요약 생성 중...
```

---

## Error State

Show user-friendly error messages.

Examples:

```text
OCR 처리에 실패했습니다.
```

```text
요약 생성 중 오류가 발생했습니다.
```

```text
서버에 연결할 수 없습니다.
```

---

## Mock Mode

The application must support mock mode.

Example:

```js
const USE_MOCK = true;
```

When enabled:

```text
Use mockSummary.js
```

When disabled:

```text
Call /api/summarize
```

---

## Recommended Project Structure

```text
src/

├── app.js

├── components/
│   ├── InputPanel.js
│   ├── ResultPanel.js

├── services/
│   ├── ocrService.js
│   ├── summarizeService.js

├── mock/
│   └── mockSummary.js

├── utils/
│   ├── textCleaner.js
│   ├── storage.js
│   └── markdownBuilder.js
```

---

## Do Not Build Yet

Do not implement:

* User Authentication
* Database
* Team Collaboration
* Sharing Features
* Vector Search
* RAG
* Knowledge Graph
* Complex Tag System
* Dashboard Analytics

---

## Goal

Transform:

```text
OCR Text
+
User Memo
```

Into:

```text
One-line Summary
Key Points
Lessons Learned
```

as quickly and simply as possible.
