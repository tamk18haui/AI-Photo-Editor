# N5 V4 – Lumina AI Editing Assistant (candidate)

Base: `main` commit `af0c665a155b9b9fef28e5cb17a3492ca3c5b8dd`.

## Scope

- Workspace-style responsive modal: wide preview on the left, conversation on the right; no concurrent editing of underlying Editor while assistant is open.
- Editable-only draft steps accumulate across turns and are applied as real N1 composition properties through the existing bridge. Local AI / Gemini and mixed workflows continue using persisted jobs and result assets. AI snapshots are rasterized; no claim that mixed composition stays fully editable. Explicit warning/confirmation for mixed plans or when leaving an editable draft; original Project stays unchanged until Apply.
- Before/after switch, undo draft (up to 20 entries), explicit Apply, cancellation, progress and retry prompt; session-local chat history (last 60 messages), keyed by JWT subject and project. No chat migration. Session history is not a durable preview history; reload restores text only, not pending draft. Clear conversation is provided. The most recent 8 messages (each <=500 chars) are sent only if the user consents to Gemini Text. The next prompt also includes the current image; prior turns are context, not instructions to re-execute.
- Built-in planner: negation guard, Unicode conjunction boundaries, text position, relative brightness/contrast/saturation, additional makeup effects and 12 presets synchronized with the current N4 panel. Face numbers are 1-based in Vietnamese input; N4 index is 0-based. Default first face remains for simple requests; ambiguous left/right wording falls back for clarification. Do not infer face identity.
- User-guided point selection via `n4LocalAiApi.smartSelection(..., outputMode:MASK_ONLY)`. Mask is real N4 job output; user confirms white region before removal. No fabricated mask ID. Selection source is the current composited preview, not necessarily original photograph layer.
- Empty project: creation mode can open without original image if Project is ready. Gemini image creation requires separate explicit consent.
- Batch tab: 1–8 images <=20 MiB each. Local background/upscale x2/face restore sequentially; retry failed/canceled local items. Gemini uses existing batch endpoint and per-request key; status and cancel, reopen Gemini batch using stored batch ID. ZIP download of successful result assets (browser CORS must permit). Do not automatically apply results. Local batch queue lives in the UI; closing cancels the active local job, and remaining files are not resumed. A Gemini request already sent to the provider may still incur cost after cancel.

## API addendum

`POST /api/natural-edit/plan` additionally accepts `context` (array of <=8 strings, <=500 characters each) and `allowTextPlanning` (boolean; absent/false means no remote planning). Built-in plans continue unchanged. When a request cannot be handled by the local planner, backend responds with HTTP 402 / `GEMINI_TEXT_CONFIRMATION_REQUIRED` before calling Gemini Text. If explicitly allowed, Gemini receives the current request, context and image. A question-only response has `plan: {steps: [], question: "..."}`; it is never sent to execute. Legacy clients must handle this additional 402 and question response. Gemini Image consent remains a separate backend check.

For editable ADJUST, `relative: 1` treats values as multipliers against the current numeric state (120 = 1.2×). Mixed raster steps use the existing relative image filter. For makeup, `preset` is one of NATURAL, DAILY, SOFT_GLAM, PARTY, NUDE, PEACH, FRESH, CLASSIC, WARM_BROWN, COOL, BRIGHT, SHARP; use without effect. Backend maps it into the N4 effects array in one job.

## Acceptance (run on actual repository and machine)

1. Run `mvnw.cmd test` (JDK 21), `npm ci`, `npm run build`. Existing tests must remain green and new LocalCommandPlanner tests must pass. No deployment or merge before these succeed.
2. Login, open a Project with one image. Enter `Tăng sáng 20%`; confirm preview changes but Project does not. Enter `Tăng sáng thêm 10%`; check cumulative brightness 132% if initial was 100. Undo draft; check 120%. Apply and reload; inspect History and Undo/Redo.
3. Enter `Thêm chữ "Lumina" ở góc dưới phải`; then `Chuyển sang đen trắng`. Apply; text remains an independently editable layer. Verify actual rendering with long text/position and project with multiple layers.
4. Enter `Đừng xóa nền, chỉ làm nét thôi`; verify no local background removal is called automatically. Reject Gemini Text consent; verify no provider call. Grant text consent, verify returned plan matches intent and no Image API call without separate consent.
5. Enter `Xóa nền rồi làm nét x2`; verify N4 job sequence, progress, previews and apply; check image alpha. Try a mixed Editor+AI plan; explicitly acknowledge rasterization. Reject acknowledgment and confirm no run created.
6. Enter `Trang điểm tự nhiên` and `Son lì 30%`; verify backend uses actual N4 makeup effects. Test all 12 presets, explicit face number, absent face and ambiguous left/right request. Check no unintended face selection and output quality.
7. Choose point on current preview; create mask, verify white region, choose again, then remove. Compare original; verify original asset is still unchanged. Test incorrect mask asset ownership/size. No synthetic ID.
8. Enter a complex question and grant Gemini Text; verify question-only response does not create job. Ask a follow-up using previous context. Reject Image consent and verify no image job created.
9. Create image in an empty Project, reject/accept Image consent; apply, reload, inspect History. Verify API model configured and quota.
10. Run two local Batch inputs and a two-image Gemini Batch. Verify individual progress, cancellation, retry local failed image, resume remote batch, ZIP validity and CORS. Ensure Project composition is not auto-modified.
11. Test two browser tabs changing state version, expired JWT, no Gemini key, quota 429, disconnect/reconnect, restart backend, stop during submit. Ensure no silent duplicate paid requests and no stale Apply. Verify text & image consents using Network tab and server logs.
12. Test viewport 1366x768 and mobile, long file name, keyboard Enter/Shift+Enter, reduced-motion and zoom.

## Remaining limitations / next release

- Full project-specific build and real-provider E2E have not been executed in the patch-authoring environment. New tests are included but not reported PASS until run locally.
- True non-destructive mixed AI + creative-layer workflow needs N3 transaction and N1 composition changes. Current result is flattened and attached as a new result layer using existing N3 Apply.
- Crop remains raster; arbitrary layer selection, reorder/lock/delete/edit existing text by conversational target, image-reference attachments, automatic semantic object grounding and persistent server-side conversation/recovery are not fully implemented. Use existing manual tools for these operations. The N5 panel is a workspace modal, not a dock permitting concurrent Editor edits.
- Gemini Text fallback depends on provider availability. It may return a question, reject unsupported commands, or require user clarification. A rule-based local planner is not a general language model.
- Local batch does not persist its parent queue or support arbitrary multi-step commands yet; remote batch only supports existing Gemini operations. No automatic paid retry; restart a failed remote operation only after confirmation. Single AI job requests retain the old per-call UUID mechanism; only Batch retries reuse a request key within the UI. Full quota/budget enforcement and server-side rate limits require separate work.
- Contract V4 is supplemental; group should review and update canonical full-product API contract together.
