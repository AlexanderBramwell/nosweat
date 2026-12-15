## Description
<!-- Provide a brief description of the changes in this PR -->

## Type of Change
<!-- Check the relevant option(s) -->

- [ ] 🐛 Bug fix (non-breaking change which fixes an issue)
- [ ] ✨ New feature (non-breaking change which adds functionality)
- [ ] 💥 Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] 📝 Documentation update
- [ ] 🎨 Style update (formatting, renaming)
- [ ] ♻️ Code refactor (no functional changes)
- [ ] ⚡ Performance improvement
- [ ] ✅ Test update
- [ ] 🔧 Build configuration change

## Related Issues
<!-- Link to related issues using #issue_number -->

Closes #

## Plan
<!-- Name the plan step this PR completes, and the audit issues it closes. Write "none" when there is no issue. -->

- **Step:**
- **Issues closed:**

## Changes Made
<!-- List the specific changes made in this PR -->

-
-
-

## Testing
<!-- Confirm these from GitHub CI and the cloud run. Nothing in this list is run on a local machine. -->

**Cloud and CI (before requesting review):**
- [ ] GitHub CI is green: lint (0 errors), typecheck and build, and the anti-tech-debt guardrails
- [ ] Affected `/api/*` endpoints were smoke-tested in the cloud run or on the preview (expected status codes)
- [ ] If the schema changed, migrations applied cleanly in the cloud agent's disposable database

**On the Vercel preview (this PR):**
- [ ] No CSP / console errors loading a gym site
- [ ] Stripe **test-mode** checkout works end-to-end (if payments/CSP touched)
- [ ] Fonts, images, and auth behave as expected

## Guardrails
<!-- Tick each line, or write n/a and a one-line reason. Fill in the blank beside any line that asks for a result. -->

- [ ] Plan step ID and issues closed are filled in above
- [ ] Preview URL:
- [ ] What to click (a screen change needs this; name the seeded role for each check, for example "Sign in as: owner"):
- [ ] Journey impact (owner, member, coach, visitor, all journeys, or none):
- [ ] Components or tokens reused (no one-off styles):
- [ ] Tests added:
- [ ] Storybook stories added:
- [ ] axe results:
- [ ] Visual diff results:
- [ ] Bundle size (main chunk, against the budget):
- [ ] Only Stripe test keys are used. No live Stripe key is added or referenced

## Screenshots (if applicable)
<!-- Add screenshots to demonstrate visual changes -->

## Checklist
<!-- Check all that apply -->

- [ ] My code follows the project's style guidelines
- [ ] I have performed a self-review of my own code
- [ ] I have commented my code, particularly in hard-to-understand areas
- [ ] I have made corresponding changes to the documentation
- [ ] My changes generate no new warnings or errors
- [ ] I have added tests that prove my fix is effective or that my feature works
- [ ] New and existing tests pass in CI
- [ ] Any dependent changes have been merged and published

## Additional Notes
<!-- Add any additional information that reviewers should know -->
