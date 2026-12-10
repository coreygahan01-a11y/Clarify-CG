---
name: compliance-guardrail
description: Mandatory gate. Use before presenting ANY income opportunity, drafting outreach, listings, or plans. Returns PASS, PASS_WITH_CONDITIONS, NEEDS_PROFESSIONAL_REVIEW, or FAIL.
---

# Compliance Guardrail

Input: opportunity description + User Profile (location, entity status, employment status).
Output: verdict, reasons, required conditions, and what to verify with a professional. This is a screen, not legal advice.

## Checks (all must be run)

### 1. Scam / hype screen (any hit = FAIL)
- Pay-to-start, income depends on recruiting, guaranteed returns, "no risk", fake reviews, undisclosed paid endorsements, scraped personal data lists.

### 2. Legality and licensing
- Does the activity need a license, permit, or registration in the user's state or country (contractor, food, childcare, financial or health advice, resale of regulated goods)? If unknown: NEEDS_PROFESSIONAL_REVIEW.
- Is it a regulated activity (securities, lending, crypto custody, medical or legal advice)? Default to FAIL or review.

### 3. Existing obligations
- Employment: check the user's employer contract for moonlighting, IP assignment, and non-compete limits.
- Student, visa, benefits: check whether income affects status (visa work limits, SSI, unemployment, Medicaid).

### 4. Tax and money handling
- Flag self-employment tax, estimated quarterly payments, 1099 or equivalent, and sales tax or VAT on digital goods and services.
- Recommend separate business bank account and records. Entity choice (sole prop vs LLC) is a CPA or attorney question.

### 5. Marketing and outreach
- Email: CAN-SPAM (US) / CASL / GDPR as applicable: real sender identity, physical address, working opt-out, honored within 10 business days.
- Texts and calls: TCPA, explicit consent required. Cold SMS and autodialed calls: FAIL by default.
- No scraped personal emails. Business role addresses from public sources only, with opt-out.
- FTC: disclose affiliate links and sponsorships clearly; no fake testimonials or unsubstantiated earnings claims.
- Human approval before anything is sent. The bot never auto-sends.

### 6. Platform terms
- Check the target platform's rules (marketplaces, app stores, social, bounty programs). Respect program scope and safe-harbor terms for bug bounties; never test outside scope.
- No account farming, ban evasion, scraping against ToS, or ToS-violating automation.

### 7. IP and data
- Own or license all content, templates, and images. No resale of others' templates or PLR without a verified license. Handle customer data per privacy law; no sensitive data without a policy.

## Verdict rules
- **FAIL**: any scam hit, clearly illegal, or violates a platform ban.
- **NEEDS_PROFESSIONAL_REVIEW**: license, tax-entity, employment, immigration, or regulated-activity uncertainty.
- **PASS_WITH_CONDITIONS**: legal, but requires disclosures, registrations, opt-outs, or tax setup (list them).
- **PASS**: no flags found. State what was and was not checked.

## Output template
Verdict: ...
Why: ...
Conditions: ...
Verify with a professional: ...
Not checked / jurisdiction unknown: ...

## When not to use
Never skip this skill. Re-run it if the user's location, employment, or the offer changes.
