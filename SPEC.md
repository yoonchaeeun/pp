# SPEC.MD

## Project Name

Screenshot Note Builder

---

## Purpose

A personal productivity tool that converts screenshots, OCR text, and personal notes into concise summary notes.

---

## Features

### Category Selection

Options:

```text
Stock
AI Column
```

Default:

```json
{
  "category": "stock"
}
```

Internal Values:

```json
{
  "category": "stock"
}
```

```json
{
  "category": "ai_column"
}
```

---

### Screenshot Input

Supports:

* Paste Screenshot
* Drag and Drop
* Select Image Files

Output:

```text
ocrText
```

---

### OCR Text Input

Field:

```text
ocrText
```

Supports:

* OCR extracted text
* Manual paste

---

### User Memo Input

Field:

```text
userMemo
```

Examples:

* Personal thoughts
* Important points
* Future reference notes
* Personal opinions

---

### Summarization

Input:

```json
{
  "category": "stock",
  "ocrText": "",
  "userMemo": ""
}
```

Output:

```json
{
  "oneLineSummary": "",
  "keyPoints": [],
  "lessons": []
}
```

Response Types:

```json
{
  "oneLineSummary": "string",
  "keyPoints": [
    "string"
  ],
  "lessons": [
    "string"
  ]
}
```

---

## UI Components

### InputPanel

Contains:

* Category Selector
* Screenshot Input
* OCR Text Input
* User Memo Input
* Generate Summary Button
* Reset Button

---

### ResultPanel

Contains:

* One-line Summary
* Key Points
* Lessons Learned
* Copy Result Button

---

## UI Layout

```text
Header

Category Selector

Left Panel
- OCR Input
- OCR Text
- User Memo

Right Panel
- One-line Summary
- Key Points
- Lessons Learned
```

---

## API

### Endpoint

```http
POST /api/summarize
```

### Request

```json
{
  "category": "stock",
  "ocrText": "OCR text",
  "userMemo": "User memo"
}
```

### Response

```json
{
  "success": true,
  "data": {
    "oneLineSummary": "Summary",
    "keyPoints": [
      "Point 1",
      "Point 2",
      "Point 3"
    ],
    "lessons": [
      "Lesson 1",
      "Lesson 2",
      "Lesson 3"
    ]
  }
}
```

### Error Response

```json
{
  "success": false,
  "message": "Failed to generate summary."
}
```

---

## Validation

### Empty Input

Condition:

```text
ocrText === ""
and
userMemo === ""
```

Message:

```text
OCR 텍스트 또는 사용자 메모를 입력해주세요.
```

---

### Missing Category

Message:

```text
주식 또는 AI 칼럼을 선택해주세요.
```

---

### Maximum Length

ocrText

```text
10000 characters
```

userMemo

```text
3000 characters
```

---

## Loading State

```text
요약 생성 중...
```

---

## Error State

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

```js
const USE_MOCK = true;
```

Mock Source:

```text
mockSummary.js
```

Future:

```js
const USE_MOCK = false;
```

---

## Application State

```js
const state = {
  category: "stock",
  screenshots: [],
  ocrText: "",
  userMemo: "",
  summary: null,
  loading: false
};
```

---

## V1 Scope

Implement:

* Category Selection
* Screenshot Input
* OCR Processing
* OCR Text Input
* User Memo Input
* Mock Summarization
* One-line Summary
* Key Points
* Lessons Learned
* Copy Result
* Loading State
* Error State

---

## Out of Scope

* Authentication
* Database
* Sharing
* Search
* Tags
* Dashboard
* Team Features
* Notifications
* Analytics

---

## Success Criteria

The user can:

1. Select a category.
2. Paste a screenshot.
3. Extract OCR text.
4. Write personal notes.
5. Generate a summary.
6. Read:

   * One-line Summary
   * Key Points
   * Lessons Learned

within a single screen.
