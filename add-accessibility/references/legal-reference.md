# Legal & Regulatory Reference (Digital Accessibility)

> **Not legal advice.** This reference summarizes primary public legal and regulatory sources to help engineers understand context and scope. It does **not** constitute legal advice, does **not** determine legal applicability, exemptions, undue burden, or fundamental alteration for any organization, and does **not** guarantee legal compliance or immunity from demand letters or lawsuits. Legal applicability and risk decisions belong to qualified legal counsel.

---

## Core Distinctions

1. **Legal requirements ≠ engineering standards.** Laws establish nondiscrimination obligations, covered entities, enforcement mechanisms, and remedies. Technical standards (such as WCAG 2.1 AA or WCAG 2.2 AA) are engineering benchmarks that regulations may incorporate directly (e.g., ADA Title II 2024 rule, Revised Section 508, EN 301 549) or reference as practical guidance (e.g., DOJ ADA Title III guidance).
2. **WCAG 2.2 AA is not universally mandated by statute for every private business.** Many statutes (such as ADA Title III) do not name a specific WCAG version in the statutory text, and regulatory rules that do adopt a technical standard often specify WCAG 2.1 AA (ADA Title II 2024 rule) or WCAG 2.0 AA (Revised Section 508). Targeting **WCAG 2.2 Level A & AA** is a strong engineering default because it is backward-compatible with WCAG 2.0 AA and 2.1 AA while addressing modern mobile, focus, and authentication barriers.
3. **Fixing automated findings does not guarantee legal compliance or prevent lawsuits.** Automated scanners detect only a fraction of WCAG barriers. Conformance and legal risk reduction require semantic engineering, manual keyboard and assistive-technology testing, ongoing maintenance, and—where required—legal counsel review.

---

## United States Federal Framework

### ADA Title II (State and Local Government Entities)
- **Statute:** Americans with Disabilities Act of 1990, Title II, 42 U.S.C. §§ 12131–12165.
- **Implementing Regulation (2024 Final Rule):** 28 CFR Part 35, Subpart H — *Nondiscrimination on the Basis of Disability; Accessibility of Web Information and Services of State and Local Government Entities*, 89 Fed. Reg. 31320 (published April 24, 2024; effective June 24, 2024).
- **Primary Source:** [ADA.gov — Fact Sheet: New Rule on the Accessibility of Web Content and Mobile Apps Provided by State and Local Governments](https://www.ada.gov/resources/2024-03-08-web-rule/) and [28 CFR Part 35](https://www.ecfr.gov/current/title-28/chapter-I/part-35).
- **Technical Standard Adopted:** **WCAG 2.1 Level AA** for web content and mobile apps of state and local governments, with narrow enumerated exceptions (archived web content, preexisting conventional electronic documents, certain third-party content, individualized password-protected documents, preexisting social media posts).
- **Compliance Deadlines:**
  - **April 24, 2026:** Public entities serving a population of 50,000 or more.
  - **April 26, 2027:** Public entities serving a population under 50,000, and special district governments.
- **Engineering Note:** Building to WCAG 2.2 AA satisfies WCAG 2.1 AA (WCAG 2.2 AA is strictly backward-compatible with 2.1 AA, aside from the obsolete 4.1.1 criterion).

### ADA Title III (Places of Public Accommodation)
- **Statute:** 42 U.S.C. §§ 12181–12189; implementing regulations at 28 CFR Part 36.
- **Primary Source:** [ADA.gov — Guidance on Web Accessibility and the ADA (March 18, 2022)](https://www.ada.gov/resources/web-guidance/).
- **Key Points:**
  - Title III prohibits discrimination on the basis of disability by "places of public accommodation" (broadly covering private businesses open to the public) and requires effective communication (28 CFR § 36.303).
  - As of the 2022 DOJ guidance, **DOJ has not enacted a binding Title III technical regulation specifying a WCAG version for private-sector websites**, though DOJ consistently takes the position that ADA Title III applies to websites of public accommodations and points to WCAG (and Section 508) as helpful technical guidance.
  - Federal circuits are split on whether a website with **no nexus to a physical brick-and-mortar location** is a "place of public accommodation" under Title III (e.g., First/Second/Seventh Circuits have found web-only businesses can be covered; Third/Sixth/Ninth/Eleventh Circuits have generally required a nexus to a physical place). **Do not** determine nexus or coverage for a client—flag for legal counsel.

### DOJ Web Accessibility Guidance
- **Primary Source:** [Guidance on Web Accessibility and the ADA (U.S. Department of Justice, Civil Rights Division, March 18, 2022)](https://www.ada.gov/resources/web-guidance/).
- **Highlights:** Explains why web accessibility matters, lists common barriers (poor color contrast, color-only cues, missing alt text, missing captions, inaccessible forms, mouse-only navigation), clarifies how ADA Title II and Title III apply, and notes that businesses have flexibility in how they comply under Title III while pointing to WCAG as a recognized benchmark.

### Section 504 of the Rehabilitation Act
- **Statute:** 29 U.S.C. § 794 (prohibits disability discrimination in programs or activities receiving federal financial assistance, or conducted by federal executive agencies).
- **Agency Rules:** Federal agencies issue their own Section 504 regulations. Notably, the **U.S. Department of Health and Human Services (HHS)** finalized its updated Section 504 rule (45 CFR Part 84, 89 Fed. Reg. 40066, published May 9, 2024), adopting **WCAG 2.1 Level AA** for web content and mobile apps of HHS-funded recipients (e.g., healthcare providers, hospitals, social service agencies), with compliance deadlines of **May 11, 2026** (15+ employees) and **May 10, 2027** (< 15 employees).
- **Primary Source:** [HHS Section 504 Final Rule Fact Sheet](https://www.hhs.gov/civil-rights/for-individuals/disability/section-504-rehabilitation-act-of-1973/index.html) and [45 CFR Part 84](https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-A/part-84).

### Section 508 of the Rehabilitation Act
- **Statute:** 29 U.S.C. § 794d.
- **Implementing Standard:** Revised Section 508 Standards, **36 CFR Part 1194** (U.S. Access Board, effective January 18, 2018).
- **Primary Source:** [U.S. Access Board — Revised 508 Standards](https://www.access-board.gov/ict/) (specifically **E205.4** incorporating **WCAG 2.0 Level A and Level AA** by reference).
- **Applicability:** Federal executive agencies and Information and Communication Technology (ICT) procured, developed, maintained, or used by federal agencies. Vendors selling software/web apps to federal agencies are typically asked for an **Accessibility Conformance Report (ACR)** using the **VPAT 2.5** template (or OpenACR).

---

## California & Ninth Circuit Considerations

### California Unruh Civil Rights Act
- **Statute:** California Civil Code § 51 (specifically § 51(f): *"A violation of the right of any individual under the federal Americans with Disabilities Act of 1990 shall also constitute a violation of this section"*).
- **Remedies:** California Civil Code § 52(a) provides statutory minimum damages (commonly **$4,000 per violation**) plus attorney's fees, which is a major driver of California digital accessibility litigation.
- **Primary Source:** [California Legislative Information — Civil Code § 51](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=51.) and [§ 52](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=52.).

### California Disabled Persons Act (CDPA)
- **Statute:** California Civil Code §§ 54–55.3 (guarantees full and equal access to places of public accommodation; § 54.1(d) also incorporates ADA violations; § 54.3 provides statutory minimum damages of **$1,000 per violation** plus attorney's fees, though plaintiffs cannot recover statutory damages under both Unruh and CDPA for the same violation).
- **Primary Source:** [California Legislative Information — Civil Code § 54](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=54.).

### Key California & Ninth Circuit Case Law Context
- **`Robles v. Domino's Pizza, LLC`, 913 F.3d 898 (9th Cir. 2019):** Held that ADA Title III applies to a website and mobile app that have a **nexus** to physical restaurants (places of public accommodation), and rejected the argument that the absence of DOJ Title III web regulations violates due process.
- **`Thurston v. Midvale Corp.`, 39 Cal. App. 5th 634 (2019):** California Court of Appeal affirmed Unruh Act liability for a restaurant's inaccessible website with a nexus to its physical restaurant; held that offering a phone number or email address as an alternative did not cure an inaccessible website under the facts of that case.
- **`Martinez v. Cot'n Wash, Inc.`, 81 Cal. App. 5th 1026 (2022):** California Court of Appeal held that a **standalone, online-only retail website** with no physical storefront is **not** a "place of public accommodation" under ADA Title III (for Unruh § 51(f) purposes) and that intentional discrimination must be shown for a standalone Unruh claim. (Note: litigation over nexus, intentional discrimination, and pleading standards continues to evolve in California state and federal courts—always defer to counsel.)

---

## European Union

### European Accessibility Act (EAA)
- **Directive:** Directive (EU) 2019/882 of the European Parliament and of the Council of 17 April 2019 on the accessibility requirements for products and services.
- **Primary Source:** [EUR-Lex — Directive (EU) 2019/882](https://eur-lex.europa.eu/eli/dir/2019/882/oj).
- **Effective Enforcement Date:** **June 28, 2025** (Member States transpose the directive into national law; certain transitional periods apply to existing service contracts and self-service terminals).
- **Scope:** Covers enumerated products and **private-sector services** placed on the EU market—including **e-commerce services**, consumer banking, electronic communications, e-books, passenger transport services, and access to audiovisual media services—subject to microenterprise exemptions (< 10 employees and <= €2M annual turnover/balance sheet for services) and disproportionate burden / fundamental alteration provisions assessed under national law.
- **Harmonised Technical Standard:** **EN 301 549** (which incorporates WCAG 2.1 AA in v3.2.1 and is being updated toward WCAG 2.2 AA).
- **Public-Sector Counterpart:** EU Web Accessibility Directive (Directive (EU) 2016/2102) applies to public-sector bodies and requires a published accessibility statement.

---

## Boundaries for Agents Using This Skill

- **Never** provide legal advice, interpret statutory exemptions (e.g., microenterprise, religious entity, private club), or decide whether "undue burden", "disproportionate burden", or "fundamental alteration" applies.
- **Never** claim that passing automated tools or applying this skill achieves "ADA compliance", "WCAG certification", or "lawsuit protection".
- **Do** frame technical work accurately: e.g., *"Tested against WCAG 2.2 Level A and AA engineering criteria; see the report for automated findings, manual checks still required, and known limitations."*
- When legal applicability, deadlines, demand letters, or formal conformance claims (VPAT/ACR, published accessibility statements) arise, explicitly recommend review by qualified legal counsel and/or an independent accessibility auditor.
