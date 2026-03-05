# Add Webhook Directive

## Goal
Register a new webhook endpoint that maps to a directive and deploy it via Modal.

## Steps

1. **Create the directive file** in `directives/` describing what the webhook should do
   - Include: goal, inputs (expected payload), tools to use, outputs, edge cases
   - Name it descriptively: `weekly_report.md`, `new_lead_alert.md`, etc.

2. **Register in webhooks.json** - Add an entry to `execution/webhooks.json`:
   ```json
   {
     "webhooks": {
       "your-slug": {
         "directive": "your_directive.md",
         "tools": ["send_email", "read_sheet", "update_sheet"],
         "description": "Short description of what this webhook does"
       }
     }
   }
   ```
   - `slug`: URL-safe identifier (kebab-case)
   - `directive`: filename in `directives/`
   - `tools`: subset of available tools this webhook can use
   - `description`: human-readable summary

3. **Deploy to Modal**:
   ```bash
   modal deploy execution/modal_webhook.py
   ```

4. **Test the endpoint**:
   ```bash
   curl -X POST "https://nick-90891--claude-orchestrator-directive.modal.run?slug=your-slug"
   ```

5. **Verify Slack notification** appears in the activity channel

## Available Tools
- `send_email` - Send email via configured service
- `read_sheet` - Read from Google Sheets
- `update_sheet` - Write to Google Sheets

## Edge Cases
- Slug must be unique across all webhooks
- Directive file must exist before deploying
- Tools array should only include tools the webhook actually needs (principle of least privilege)
- If Modal deploy fails, check `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET` in `.env`

## Endpoints After Deploy
- List: `https://nick-90891--claude-orchestrator-list-webhooks.modal.run`
- Execute: `https://nick-90891--claude-orchestrator-directive.modal.run?slug={slug}`
- Test email: `https://nick-90891--claude-orchestrator-test-email.modal.run`
