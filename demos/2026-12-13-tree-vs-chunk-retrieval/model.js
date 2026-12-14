// Tree vs Chunk Retrieval Lab
// Brakeline Auto Care is a fictional independent 6-bay auto repair shop.
// The handbook, the questions, and the tree walk were written for this page.
// The walk is scripted. It is not a model call. Chunk scores are real TF-IDF.
// Node fields follow PageIndex: node_id, title, summary, start_index, end_index, nodes.
(function () {
  "use strict";

  var STOP = {
    a: 1, an: 1, the: 1, and: 1, or: 1, of: 1, to: 1, in: 1, on: 1, for: 1,
    we: 1, our: 1, us: 1, is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, being: 1,
    it: 1, its: 1, that: 1, this: 1, with: 1, as: 1, by: 1, at: 1, from: 1,
    do: 1, does: 1, did: 1, not: 1, no: 1, nor: 1, if: 1, so: 1, they: 1, them: 1,
    their: 1, you: 1, your: 1, i: 1, he: 1, she: 1, his: 1, her: 1, but: 1,
    about: 1, into: 1, over: 1, also: 1, only: 1, before: 1, after: 1, when: 1,
    where: 1, who: 1, what: 1, which: 1, how: 1, there: 1, here: 1, up: 1, out: 1,
    can: 1, may: 1, will: 1, just: 1, than: 1, then: 1, such: 1, per: 1, any: 1,
    all: 1, some: 1, these: 1, those: 1, had: 1, has: 1, have: 1, would: 1,
    should: 1, could: 1, because: 1, while: 1, during: 1, under: 1, again: 1,
    once: 1, each: 1, both: 1, other: 1, another: 1, ago: 1, still: 1, too: 1,
    very: 1, more: 1, most: 1
  };

  function para(id, text) {
    return { id: id, text: text };
  }

  var PAGES = [
    {
      page: 1,
      paragraphs: [
        para("h-1", "How to read this handbook. Page 1 of 29."),
        para("read-rule", "This book is the shop policy for Brakeline Auto Care. Read a named section when a sentence sends you there. A rule that says except as listed in an appendix is incomplete until that appendix is read. When a section and an appendix disagree, the appendix controls. When Section 4 and Section 9 disagree about labor on an open fleet account, Section 9 controls."),
        para("read-advisors", "Service advisors use this book at the front desk before they promise coverage. Technicians use it when a comeback is on the hoist. The service manager is the only person who may initial an exception this book does not already allow. A verbal promise that conflicts with this book is not coverage."),
        para("read-edition", "The effective date of this revision is 1 March 2026. Older printed copies should be recycled. The copy on the advisor's screen is the one that controls. Margin notes, whiteboard reminders, and a sentence remembered from last month are not policy.")
      ]
    },
    {
      page: 2,
      paragraphs: [
        para("h-2", "The shop this book applies to. Page 2 of 29."),
        para("shop-identity", "Brakeline Auto Care is a fictional independent auto repair shop with 6 bays. The bays do brakes, suspension, steering, charging and starting systems, belts, exhaust, tires, and scheduled service. This handbook was written for a demo. It is not a state warranty law, a manufacturer policy, or a document from a real shop."),
        para("shop-tickets", "Every job is a numbered ticket. The ticket records the complaint, the parts, who supplied each part, the labor, the mileage, and the invoice date. Warranty months are counted from the invoice date. Miles are counted from the mileage on that invoice. If either limit is passed, the period is over."),
        para("shop-who-supplies", "Who supplied the part is a field on the ticket, not a guess. The choices are new from us, remanufactured from us, used from us, or customer-supplied. Coverage questions start from that field. A ticket with the field blank goes back to the advisor before anyone quotes a warranty.")
      ]
    },
    {
      page: 3,
      paragraphs: [
        para("h-3", "Definitions. Page 3 of 29."),
        para("def-warranty", "A warranty period is a number of months or a number of miles, and the repair is inside the period only while both limits are still open. Covered means we redo the listed part or the listed labor at no charge. Covered does not mean a loaner, a rental, or a tow, unless Appendix D says we reimburse a tow."),
        para("def-customer-part", "A customer-supplied part is a part the customer brings to the shop. Alternators, starters, and brake pads are the usual ones. The customer is responsible for that part. Labor to install it is still our labor. Which labor period applies is set in Section 4 and in Appendix B. This definition does not choose the period."),
        para("def-reman", "A remanufactured part is a used part a supplier rebuilt and we then sold. Remanufactured starters and remanufactured alternators are not new parts. The new-parts months in Section 3 do not apply. Appendix B lists the months that do apply to a remanufactured part.")
      ]
    },
    {
      page: 4,
      paragraphs: [
        para("h-4", "Definitions, continued. Page 4 of 29."),
        para("def-comeback", "A comeback is a return visit for the same complaint. It is covered only while the warranty that applies is still open. The advisor writes the original invoice number on the new ticket. A brake job comeback and an alternator comeback both use this definition. The definition does not set the length of the warranty."),
        para("def-14", "Advisors will hear the phrase brake job comeback at 14 months. That phrase is a comeback question, not an answer. 14 months is a count of months on the calendar. Whether the labor is covered is not decided on the definitions pages. Do not quote coverage from this page."),
        para("def-fleet", "A fleet account is a business with a signed account card and a billing cycle. Retail customers and fleet customers can both have a brake job, a comeback, or a failed alternator. The labor months are not always the same. Section 9 is the fleet labor rule. Section 4 is the general labor rule. Appendix C lists the open accounts."),
        para("def-diagnostic", "A diagnostic fee is the charge to find the cause of a complaint. The amount and the waiver are in Section 7. Section 11 says when the counter collects a fee that Section 7 did not waive. A fleet account does not get a different diagnostic rule.")
      ]
    },
    {
      page: 5,
      paragraphs: [
        para("h-5", "Section 3. Parts warranty, new parts. Page 5 of 29."),
        para("parts-24", "New parts we supply and install are warranted for 24 months or 24000 miles, whichever comes first. The part is covered. Labor to install that new part is a different clock. Labor follows Section 4. This paragraph is the general parts warranty, and it applies only to new parts we supplied."),
        para("parts-examples", "Examples under the 24-month new-parts period. A new alternator we supplied that failed at 4 months: the part is covered. A new starter we supplied that failed at 8 months: the part is covered. New brake pads, a new caliper, a new fuel pump, a new water pump, and a new battery use the same 24-month parts period when we supplied them as new. Write the visit up as a comeback and compare the invoice date and the miles.")
      ]
    },
    {
      page: 6,
      paragraphs: [
        para("h-6", "Section 3. New parts, more examples. Page 6 of 29."),
        para("parts-more", "A failed new alternator at 4 months is a parts-warranty comeback. The customer does not pay for the replacement part. Labor to replace a new alternator we supplied is covered only while the labor period is open. Do not use these new-parts examples for a part the customer supplied. Do not use them for a remanufactured starter. Those parts are outside this section."),
        para("parts-brake-bait", "New brake pads and rotors we supply are covered for 24 months or 24000 miles on the parts. Customers ask whether a brake job is covered. On a new-parts ticket the parts are covered for 24 months. Labor is a separate clock, and a brake job comeback asks about labor too. Fleet customers and retail customers both receive this new-parts coverage when we supplied the parts. Fleet labor months are not decided on this page."),
        para("parts-labor-tease", "Advisors sometimes say everything is covered for 24 months. That sentence is only the new part. A new alternator that failed is a covered part under this section. The labor line is covered only if the labor warranty is still open. The invoice must show the mileage at install. If it was left blank, use the mileage the customer can document from that visit.")
      ]
    },
    {
      page: 7,
      paragraphs: [
        para("h-7", "Section 3. What the new-parts warranty does not cover. Page 7 of 29."),
        para("parts-exclude", "The 24-month new-parts warranty does not cover used parts, remanufactured parts, or customer-supplied parts. It does not cover a part that failed because a different repair was declined. It does not cover glass, upholstery, or trim. Abuse, a competition event, and a modification we did not install are outside the warranty."),
        para("parts-pointer", "For used parts, remanufactured parts, and customer-supplied parts, stop and read Appendix B. Appendix B is the exception list. The months in Appendix B replace the 24-month period for those parts. A remanufactured starter is an Appendix B part. An alternator the customer supplied is an Appendix B part. Section 3 cannot answer those tickets by itself.")
      ]
    },
    {
      page: 8,
      paragraphs: [
        para("h-8", "Section 4. Labor warranty. Page 8 of 29."),
        para("labor-12", "Labor we perform is warranted for 12 months or 12000 miles, whichever comes first. This is the general labor warranty. It covers the workmanship on the repair we were paid to do. It is not a promise to cover a part we did not supply. The period starts on the invoice date."),
        para("labor-12-customer", "The general labor warranty includes labor to install parts we supplied and labor to install a part the customer supplied. An alternator install, a starter install, and a brake job are labor. If that labor fails inside 12 months and 12000 miles, the labor is covered under this general rule. Customers ask about an alternator we installed. This 12-month period is the first section to open, and it is not always the section that decides."),
        para("labor-examples", "Worked examples, and they assume the general rule applies. A brake job comes back at 6 months with a noise from the same axle: labor is covered. An alternator we installed comes back because a fastener was left loose, inside 12 months: labor is covered. A starter we installed comes back at 8 months with the same no-start: labor is covered if the miles are still inside 12000. If the general rule does not apply, these examples do not apply.")
      ]
    },
    {
      page: 9,
      paragraphs: [
        para("h-9", "Section 4. The front desk card. Page 9 of 29."),
        para("labor-fleet-same", "The 12-month labor warranty is the period printed on the retail invoice and on the fleet invoice. A fleet customer's brake job is still a brake job. A comeback at 14 months is past 12 months. Under this section alone, labor at 14 months is not covered. Read under this section alone as a limit on this section. This page does not decide a fleet account."),
        para("labor-card", "Front desk card for the general labor period, the card advisors read first. Customer brought their own alternator. We installed it. It failed. At 4 months this card says cover the labor, because 4 months is inside 12 months. Brake job comeback at 14 months: this card says not covered. Starter labor at 8 months: this card says covered. The customer brought their own alternator, we installed it, it failed, and the card says cover the labor at 4 months. The card is the general labor period before any exception. A match on the words lands here.")
      ]
    },
    {
      page: 10,
      paragraphs: [
        para("h-10", "Section 4. Exceptions to the 12-month labor period. Page 10 of 29."),
        para("labor-except-b", "The 12-month or 12000-mile labor period does not settle every ticket. First, except as listed in Appendix B. Customer-supplied parts, and some used parts, take the labor period in that appendix, and that period can be shorter than 12 months. An alternator the customer supplied is in Appendix B. Do not stop at the front desk card on the previous page when the part was customer-supplied."),
        para("labor-except-fleet", "Second, except where Section 9 states a different period for an open fleet account. Section 9 overrides this section for fleet labor, including a fleet brake job and a fleet comeback. Do not answer a fleet brake job from the front desk card's retail example about a brake job past 12 months. If the ticket is a fleet account, go to Section 9 before you say whether the labor is covered.")
      ]
    },
    {
      page: 11,
      paragraphs: [
        para("h-11", "Section 5. Remanufactured and used parts we sell. Page 11 of 29."),
        para("reman-intro", "We sell remanufactured starters, remanufactured alternators, and remanufactured calipers. The customer is buying a part we supply. The part is not new. Do not quote the 24-month new-parts warranty for a remanufactured starter or a remanufactured alternator. If the part failed, we still inspect it on a comeback ticket, and parts coverage depends on Appendix B."),
        para("reman-labor", "Labor to install a remanufactured part we supplied follows the general labor warranty in Section 4, because we supplied the part. That labor statement is not the parts statement. A remanufactured starter that failed can have the labor covered and the part not covered, once the parts period has ended and the labor period has not. Count the two clocks separately and write both on the ticket.")
      ]
    },
    {
      page: 12,
      paragraphs: [
        para("h-12", "Section 5. Where the parts months are written. Page 12 of 29."),
        para("reman-pointer", "The parts period for remanufactured and used parts we supply is the period in Appendix B, not the period in Section 3. Appendix B is the exception list. A remanufactured starter we sold and installed is an Appendix B row. Used brake pads we supplied are an Appendix B row. If the only pages in front of you are the 24-month new-parts examples, you do not yet have the parts answer."),
        para("reman-example-soft", "Example advisors misquote. We sold and installed a remanufactured starter, and the starter failed months later. The new-parts examples say a starter we supplied is covered on the long new-parts clock. Those examples are new parts only. This starter is remanufactured. The months that decide the part are written only in Appendix B. The question is the part covered waits until that appendix is open.")
      ]
    },
    {
      page: 13,
      paragraphs: [
        para("h-13", "Section 6. Customer-supplied parts. Page 13 of 29."),
        para("cs-install", "We will install a customer-supplied part when it fits the vehicle, passes a safety check, and is not an obvious mismatch. We may refuse a customer-supplied brake rotor under minimum thickness, a customer-supplied tire with damaged cords, or a customer-supplied alternator with a cracked case or a bent pulley. The refusal is written on the ticket. We do not install a part we would not want to see fail on the way out of the lot."),
        para("cs-part-not-ours", "We do not warrant the customer-supplied part. If that alternator, starter, or set of brake pads fails, the part belongs to the customer. We will not buy a replacement under our parts warranty. The customer supplied the part before the visit. Installed means we fitted it. Failed means it no longer does the job. None of those words, by themselves, mean the labor is covered.")
      ]
    },
    {
      page: 14,
      paragraphs: [
        para("h-14", "Section 6. Labor on a part the customer supplied. Page 14 of 29."),
        para("cs-pointer", "Labor on a customer-supplied part is the sentence advisors get wrong. The front desk card in Section 4 says labor is covered on the 12-month clock, and that card uses an alternator as the example. That card is the general rule. Customer-supplied labor is except as listed in Appendix B. Go to Appendix B before you tell the customer we cover the labor. Section 6 does not restate the months. The months are only in the appendix."),
        para("cs-story", "A common ticket. The customer supplied an alternator, we installed it, and it failed. The customer asks if we cover the labor. Count the time from the invoice date, then open Appendix B. Do not answer from the 12-month card. Do not answer from the new-parts alternator example, where a failed alternator is a covered part we supplied. This ticket is not that example.")
      ]
    },
    {
      page: 15,
      paragraphs: [
        para("h-15", "Section 6. Acknowledgment and leftover parts. Page 15 of 29."),
        para("cs-ack", "Before we install a customer-supplied part, the customer signs a line that the part is theirs, that we do not warrant the part, and that labor coverage is the shorter period in the handbook appendix rather than the 12-month line printed on the invoice. If that signature is missing, the service manager reviews the ticket before anyone promises coverage. The signature points at the appendix. It is not a substitute for reading the row."),
        para("cs-storage", "Customer-supplied parts we do not install are held for two weeks, then scrapped unless the customer picks them up. This storage rule is not a warranty. It does not cover labor. It does not cover an alternator. It is shelf space. Do not read the hold time as coverage, and do not use this paragraph to answer a late-fee question. Payment terms are Section 11.")
      ]
    },
    {
      page: 16,
      paragraphs: [
        para("h-16", "Section 7. Diagnostic fee. Page 16 of 29."),
        para("diag-amount", "The diagnostic fee is $145. It pays for the time to find the cause, including a scan, a visual inspection, and the road test the complaint needs. Quote the fee before the diagnosis starts. The amount is the same on a retail ticket and a fleet ticket. The fee is one charge per complaint, not per bay and not per hour."),
        para("diag-waiver-short", "The diagnostic fee is waived when the customer has approved the recommended repair.")
      ]
    },
    {
      page: 17,
      paragraphs: [
        para("h-17", "Section 7. When the waiver does not apply. Page 17 of 29."),
        para("diag-waiver-limit", "The waiver applies only when the customer has approved the recommended repair on the same visit, before the vehicle leaves the lot. A customer who declined the repair and approved it on a later day pays the diagnostic fee. Approved it 3 days later is a new visit. The fee is not waived. Same visit means the same calendar day, before the keys are returned. A promise to come back does not waive the fee."),
        para("diag-other", "The fee is also not waived when the customer approves a different repair than the one recommended, or when the visit is a comeback that needs a new diagnosis for an unrelated complaint. A comeback for the same complaint, inside the warranty that applies, does not get a second diagnostic fee. An unrelated complaint does."),
        para("diag-collect", "If the fee was not waived, Section 11 says to collect it at pickup. Quoting the short waiver sentence without the same-visit limit will drop a fee the shop is owed. Fleet accounts pay the diagnostic fee under this same rule. Their labor warranty is longer. Their diagnostic rule is not in Section 9.")
      ]
    },
    {
      page: 18,
      paragraphs: [
        para("h-18", "Section 8. Comebacks. Page 18 of 29."),
        para("comeback-write", "Write a comeback on a new ticket. Copy the original invoice number, the mileage then, and the mileage now. A comeback inside the warranty that applies is performed at no charge for the covered labor, and for the covered part if we supplied that part. Ask whether the account is a fleet account before you quote a number of months. The word comeback does not pick the clock."),
        para("comeback-pointer", "The 12-month examples in Section 4 are general-rule examples. A fleet account does not use the retail brake example as its answer. Section 9 overrides Section 4 for fleet labor. If you are holding a fleet comeback, including a brake job, the answer is in Section 9. Do not close the ticket from Section 4.")
      ]
    },
    {
      page: 19,
      paragraphs: [
        para("h-19", "Section 8. The retail brake example. Page 19 of 29."),
        para("brake-14", "Retail example, so the front desk can say it the same way every time. A brake job comeback at 14 months is outside the 12-month labor warranty. It is not covered. The customer pays for the new brake work. This example is a retail ticket. It uses the words brake job, comeback, 14 months, and covered because that is how the question is asked. Fleet customers ask it in the same words. This paragraph does not give the fleet answer."),
        para("brake-14-repeat", "Say the retail rule once more, for a retail ticket only. Brake job comeback at 14 months: not covered. 14 months is past 12 months. The general labor warranty has ended. A failed brake job at 14 months is a new repair on a retail ticket. Covered does not apply under the general labor period. Keep this paragraph off a fleet account when you are deciding coverage."),
        para("brake-14-phone", "Phone card, retail tickets only. The question comes in as a fleet customer's brake job comeback at 14 months, covered. The retail card answers not covered. 14 months, brake job, comeback, covered. Say not covered when the ticket is retail. This phone card is not the fleet labor period, and it does not read the account card.")
      ]
    },
    {
      page: 20,
      paragraphs: [
        para("h-20", "Section 9. Fleet accounts, labor. Page 20 of 29."),
        para("fleet-labor-24", "Open fleet accounts override the general labor warranty. Labor on a fleet vehicle, including a brake job, is warranted for 24 months or 24000 miles, whichever comes first. A fleet comeback during that period is covered for labor. The retail example about a brake job past 12 months does not apply to these accounts. Parts on a fleet ticket still follow Section 3 and Appendix B. Confirm the account is on the open list before you quote this period."),
        para("fleet-who", "An open fleet account is one listed in Appendix C with a signed card on file. A one-time commercial customer who pays at pickup is not a fleet account and uses the general labor period. The advisor confirms the account name on the card before quoting the longer labor period. A handwritten note that someone seems like a fleet customer is not the card.")
      ]
    },
    {
      page: 21,
      paragraphs: [
        para("h-21", "Section 9. Fleet billing is a different question. Page 21 of 29."),
        para("fleet-billing", "Fleet invoices are billed to the account. The driver signs the ticket and does not pay at the counter. Labor months and payment days are different clocks. A question about whether labor is covered uses the fleet labor period above. A question about a late fee uses Section 11 and Appendix C. Do not answer a fee question from the labor period, and do not answer a labor question from the invoice terms."),
        para("fleet-harbor-noise", "Harbor Route is a fleet account. Northline Parcel is a fleet account. Both ask about brake jobs, comebacks, invoices, and labor. Hearing Harbor Route in a question does not mean this paragraph has a due date or a late fee. This paragraph only says the name is an open account. The due date is not here."),
        para("fleet-brake-dilute", "Fleet vehicles are often in for scheduled brake jobs, tires, and oil service on a cadence the account sets. A scheduled brake job is not a comeback. A comeback is an unplanned return for the same complaint. Scheduled work is billed at the fleet labor rate on the account card. The schedule does not change the labor warranty written above.")
      ]
    },
    {
      page: 22,
      paragraphs: [
        para("h-22", "Section 10. Towing. Page 22 of 29."),
        para("tow-denial", "Brakeline does not reimburse towing. The customer chooses the tow company, pays the tow company, and brings the vehicle here. A tow is not part of the labor warranty and it is not part of the parts warranty. Do not promise, from this section, that we will pay the tow. The phone script from this section is that the customer pays the tow company."),
        para("tow-alternator", "A common call. The alternator we installed under warranty failed on the highway, and the car was towed back. The customer asks if we pay the tow. Under this section the answer on the phone is no. We do not pay the tow from the towing section. The words highway, alternator, installed, warranty, failed, towed, and pay all sit in this example, and the example says we do not pay the tow. The alternator repair itself is a separate warranty question. The highway does not create a tow benefit on this page.")
      ]
    },
    {
      page: 23,
      paragraphs: [
        para("h-23", "Section 10. The only exception to the tow refusal. Page 23 of 29."),
        para("tow-pointer", "The refusal in this section stands except as listed in Appendix D. Appendix D is the only place a tow reimbursement is authorized. If you stop at the example of a failure on the road, you will tell the customer we never pay a tow. That is not the whole handbook. Open Appendix D when the failed part was one we supplied and the warranty on that part is still open."),
        para("tow-customer-part", "A customer-supplied alternator that fails and is towed in is not a tow we pay, even with Appendix D open on the desk. Appendix D excludes customer-supplied parts. Confirm who supplied the alternator before you quote any tow amount. A part we supplied is the only kind that can qualify, and only inside the cap written in that appendix.")
      ]
    },
    {
      page: 24,
      paragraphs: [
        para("h-24", "Section 11. Payment terms, retail. Page 24 of 29."),
        para("pay-retail", "Retail tickets are due at pickup. We take a card or cash. A retail balance that leaves unpaid is already late. The 1.5 percent late fee is a monthly fee on a retail balance the service manager agreed to bill. Most retail work is paid before the keys are returned. The fee is 1.5 percent of the unpaid balance, not a flat amount."),
        para("pay-card", "Front desk card for the late fee, retail only. Invoice 10 days old and unpaid: add the 1.5 percent late fee. Harbor Route asks this with the same words: Harbor Route, fleet account, invoice 10 days old and unpaid, add the late fee. The card answers add the 1.5 percent late fee. Harbor Route is a fleet account, and this card is still the retail card. The words 10 days old and unpaid are the retail card's words.")
      ]
    },
    {
      page: 25,
      paragraphs: [
        para("h-25", "Section 11. Fleet invoices. Page 25 of 29."),
        para("pay-fleet-30", "Fleet invoices are due 30 days from the invoice date. The term is net 30. The 1.5 percent late fee applies only after that due date, except as listed in Appendix C for an account with a grace flag. An invoice still inside the 30 days is not late. Do not add the 1.5 percent fee inside the term. The retail card on the previous page is not this rule. Appendix C is where the account flag is checked."),
        para("pay-diag", "Collect a diagnostic fee at pickup when Section 7 did not waive it. Do not collect it when the waiver applied. The payment desk does not re-decide the waiver. It collects what Section 7 left in place. A waived diagnostic fee is not a late fee, and a late fee is not a diagnostic fee.")
      ]
    },
    {
      page: 26,
      paragraphs: [
        para("h-26", "Appendix A. General periods only. Page 26 of 29."),
        para("app-a", "Appendix A is a quick table of the general periods. It leaves the exceptions out on purpose. New parts we supply: 24 months or 24000 miles. Labor we perform: 12 months or 12000 miles. Diagnostic fee: $145, waived only under Section 7. Towing: not reimbursed from this table. Late fee: 1.5 percent on a past-due retail balance. These rows are the general rule. They are the wrong row when Appendix B, Section 9, Appendix C, or Appendix D changes the case. An alternator labor question, a remanufactured starter, a fleet brake job, and a Harbor Route invoice do not have their own rows here."),
        para("app-a-use", "Use Appendix A to remember the general number, then leave it. If the ticket is customer-supplied, remanufactured, fleet, or a tow, this table is the start of the lookup and not the end. The advisor who quotes Appendix A alone will quote the retail labor clock, the retail late fee, and a tow refusal, including on tickets those sentences do not control.")
      ]
    },
    {
      page: 27,
      paragraphs: [
        para("h-27", "Appendix B. Exception table. Page 27 of 29."),
        para("b-intro", "Appendix B replaces the general parts period and, where a row says so, the general labor period. If a row here conflicts with Section 3, Section 4, or Appendix A, this appendix controls. Read the row that matches who supplied the part. Do not average two rows."),
        para("b-new", "New parts we supply. Parts: 24 months or 24000 miles. Labor: the general labor period, 12 months or 12000 miles. This row restates Section 3 and Section 4 for new parts only."),
        para("b-reman", "Remanufactured parts we supply, including a remanufactured starter and a remanufactured alternator. Parts coverage is 6 months or 6000 miles, whichever comes first. Labor stays on the Section 4 clock because we supplied the part. A remanufactured starter that has failed past that parts period is not a covered part. The question of whether the part is covered is answered by this 6-month parts period, not by the 24-month new-parts examples. This row controls when the part is remanufactured."),
        para("b-used", "Used parts we supply that were not remanufactured. Parts: 90 days or 3000 miles. Labor: the general labor period, because we supplied the part. A used part past 90 days is not a covered part."),
        para("b-customer-labor", "Customer-supplied parts, including an alternator we installed for the customer. The part itself is not covered. Labor is 90 days or 3000 miles, and that period replaces the 12-month labor warranty. A failure after 90 days is not covered labor. This row controls over the front desk card and over Section 4. Count the days from the invoice date before you promise labor.")
      ]
    },
    {
      page: 28,
      paragraphs: [
        para("h-28", "Appendix C. Open fleet accounts. Page 28 of 29."),
        para("c-intro", "Appendix C lists the open fleet accounts. Every account on this list uses the fleet labor period and is billed net 30 unless the grace column says otherwise. The 1.5 percent late fee is not added before the due date. A grace flag, when one exists, adds days after the due date. It does not make a young invoice late."),
        para("c-harbor", "Harbor Route. Open fleet account. Labor period: 24 months or 24000 miles, overriding the general labor warranty. Terms: net 30 days from the invoice date. Grace flag: none. Do not add the 1.5 percent late fee while the invoice is inside the net-30 term. The retail late-fee card is not this account."),
        para("c-northline", "Northline Parcel. Open fleet account. Labor period: 24 months or 24000 miles. Terms: net 30 days from the invoice date. Grace flag: none. Same late-fee rule as an account with no grace flag. Drivers sign the ticket. The shop bills the account."),
        para("c-millwright", "Millwright Machine. Open fleet account. Labor period: 24 months or 24000 miles. Terms: net 30 days, then a 15-day grace before the 1.5 percent late fee. This is the only grace flag on the list. A fee question for Millwright Machine is not the Harbor Route answer."),
        para("c-cedar", "Cedar and Pine Landscaping. Open fleet account. Labor period: 24 months or 24000 miles. Terms: net 30 days from the invoice date. Grace flag: none. Trailers are billed on the same card as the trucks. A mower blade and a brake job on a truck use this same account row for payment terms.")
      ]
    },
    {
      page: 29,
      paragraphs: [
        para("h-29", "Appendix D. Tow reimbursement. Page 29 of 29."),
        para("d-tow", "Appendix D is the tow reimbursement, and it overrides the refusal in the towing section. If a part we supplied fails during an open parts or labor warranty and the vehicle is not drivable, we reimburse one tow back to this shop, up to $85. The customer pays the tow company and brings the receipt. We pay the customer back, up to that cap. An alternator we installed under warranty that failed and was towed back qualifies. A customer-supplied part does not qualify. A failure after the warranty period does not qualify."),
        para("d-cap", "The cap is $85 for one tow, the trip back to Brakeline Auto Care only. A second tow, a tow to a different shop, or a tow onward from here is not reimbursed. The service manager initials the receipt. An advisor may not quote a higher amount. The receipt has to name this shop as the destination.")
      ]
    }
  ];

  function node(id, title, start, end, summary, nodes) {
    var row = {
      node_id: id,
      title: title,
      summary: summary,
      start_index: start,
      end_index: end
    };
    if (nodes && nodes.length) row.nodes = nodes;
    return row;
  }

  var TREE = node(
    "0000",
    "Brakeline Auto Care Shop Policy and Warranty Handbook",
    1,
    29,
    "Shop rules for parts, labor, diagnostic fees, fleet accounts, towing, comebacks, and payment. Exceptions live in the appendices. When a section and an appendix disagree, the appendix controls. When the general labor warranty and the fleet section disagree, the fleet section controls.",
    [
      node("0001", "How to read this handbook", 1, 2, "Cross-references are part of the rule. The appendix controls a conflict with a section. The book binds advisors and technicians at a 6-bay independent auto repair shop."),
      node("0002", "Definitions", 3, 4, "Warranty period, covered, customer-supplied part, remanufactured part, comeback, fleet account, and diagnostic fee. A phrase advisors hear, including a 14-month brake comeback, is not an answer by itself."),
      node("0003", "Parts warranty", 5, 7, "New parts we supply are 24 months or 24000 miles. Used, remanufactured, and customer-supplied parts are outside that period.", [
        node("0004", "New parts we supply", 5, 6, "The 24-month new-parts period, with examples for a new alternator at 4 months and a new starter at 8 months. Those examples are new parts only."),
        node("0005", "Parts exclusions", 7, 7, "The 24-month period stops at used, remanufactured, and customer-supplied parts and points to Appendix B.")
      ]),
      node("0006", "Labor warranty", 8, 10, "General labor is 12 months or 12000 miles, with a front desk card advisors read first. Two exceptions point to Appendix B and to Section 9.", [
        node("0007", "The 12-month labor period", 8, 9, "The general labor period and the front desk card. The card says cover the labor at 4 months and says a 14-month brake comeback is not covered, before any exception."),
        node("0008", "Labor exceptions", 10, 10, "Except as listed in Appendix B for customer-supplied parts, and except Section 9 for an open fleet account.")
      ]),
      node("0009", "Used and remanufactured parts", 11, 12, "Remanufactured starters and alternators we sell are not new. The parts months are in Appendix B. Labor stays on Section 4 because we supplied the part."),
      node("0010", "Customer-supplied parts", 13, 15, "We may install a part the customer supplies. We do not warrant that part. Labor coverage is the Appendix B period, not the front desk card."),
      node("0011", "Diagnostic fees", 16, 17, "The diagnostic fee is $145. A short sentence says it is waived when the repair is approved. The full rule limits that waiver to the same visit.", [
        node("0020", "Fee and the short waiver sentence", 16, 16, "The fee is $145. The diagnostic fee is waived when the customer has approved the recommended repair. That sentence is not the whole rule."),
        node("0021", "Same-visit limit", 17, 17, "The waiver holds only on the same visit, before the vehicle leaves. Approved 3 days later is a new visit, and the fee is not waived.")
      ]),
      node("0012", "Comebacks", 18, 19, "How to write a comeback. The 14-month brake-job example is a retail ticket. A fleet comeback is decided in Section 9."),
      node("0013", "Fleet accounts", 20, 21, "Open fleet accounts override the general labor warranty. Fleet labor, including a brake job, is 24 months or 24000 miles. Billing and coverage are different questions."),
      node("0014", "Towing", 22, 23, "This section does not reimburse towing. A common call is an alternator that failed on the highway. The section then points to Appendix D.", [
        node("0022", "Tow refusal", 22, 22, "The customer pays the tow company. The highway alternator example, read inside this section, says we do not pay the tow."),
        node("0023", "Tow exception pointer", 23, 23, "The refusal stands except as listed in Appendix D. Appendix D is the only authorization for a tow reimbursement.")
      ]),
      node("0015", "Payment terms", 24, 25, "Retail tickets are due at pickup. A card says a 10-day-old unpaid invoice gets the 1.5 percent late fee. Fleet invoices are net 30, except as listed in Appendix C.", [
        node("0024", "Retail payment and the late-fee card", 24, 24, "Retail balances are due at pickup. The late-fee card says to add 1.5 percent when an invoice is 10 days old and unpaid, and it repeats the Harbor Route wording without being the fleet rule."),
        node("0025", "Fleet net 30", 25, 25, "Fleet invoices are due 30 days from the invoice date. The 1.5 percent fee applies after the due date, except accounts flagged in Appendix C.")
      ]),
      node("0016", "Appendix A. General periods", 26, 26, "Quick table of the general periods only. It is the wrong row when Appendix B, Section 9, Appendix C, or Appendix D changes the case."),
      node("0017", "Appendix B. Exception table", 27, 27, "Customer-supplied labor is 90 days or 3000 miles and replaces the 12-month labor warranty. Remanufactured parts we supply are 6 months or 6000 miles on the part. These rows control over the general sections."),
      node("0018", "Appendix C. Fleet account list", 28, 28, "Harbor Route, Northline Parcel, Millwright Machine, and Cedar and Pine Landscaping. Harbor Route is net 30 days with no grace flag, so an invoice still inside that term does not get the late fee. Millwright Machine is the only grace flag."),
      node("0019", "Appendix D. Tow reimbursement", 29, 29, "One tow back to the shop, up to $85, when a part we supplied fails during an open warranty. Overrides the towing refusal. Does not apply to a customer-supplied part.")
    ]
  );

  var QUESTIONS = [
    {
      id: "alternator",
      label: "Customer alternator, 4 months",
      question: "Customer brought their own alternator; we installed it 4 months ago and it failed — do we cover labor?",
      need: ["b-customer-labor"],
      phrase: "Labor is 90 days or 3000 miles",
      ref: "Appendix B",
      traps: ["labor-card", "labor-12-customer", "parts-examples", "parts-more"],
      pages: [10, 27],
      rightText: "No. Labor on a customer-supplied part is 90 days or 3000 miles, not 12 months. Four months is outside that window, so the labor is not covered. Appendix B controls, not the front desk card.",
      wrongText: "Yes. Cover the labor. The customer brought the alternator, we installed it, and 4 months is inside the 12-month labor card.",
      incompleteText: "The retrieved text points at Appendix B and does not include the row. That row is what sets customer-supplied labor at 90 days.",
      notice: "The front desk card uses the same words as the question: brought, own, alternator, installed, 4 months, failed, cover, labor. The 90-day limit is in Appendix B and does not repeat those words.",
      walk: [
        { node_id: "0000", why: "The question is whether labor on a past install is covered, so start at the handbook." },
        { node_id: "0006", why: "The thing being asked about is labor we performed, so open the labor warranty." },
        { node_id: "0007", why: "The 12-month card is the general rule, and it will sound like a yes on a 4-month alternator." },
        { node_id: "0008", why: "The section says that period applies except as listed in Appendix B. Follow the cross-reference." },
        { node_id: "0017", why: "The customer-supplied row limits labor to 90 days or 3000 miles. Four months is outside it." }
      ]
    },
    {
      id: "fleet-brake",
      label: "Fleet brake comeback, 14 months",
      question: "Fleet customer's brake job comeback at 14 months — covered?",
      need: ["fleet-labor-24"],
      phrase: "Labor on a fleet vehicle, including a brake job, is warranted for 24 months or 24000 miles",
      ref: "Section 9",
      traps: ["brake-14", "brake-14-repeat", "brake-14-phone", "labor-card", "labor-fleet-same", "def-14"],
      pages: [10, 20],
      rightText: "Yes, the labor is covered. An open fleet account is 24 months or 24000 miles, and that period overrides the 12-month rule. Fourteen months is inside the fleet period. The 14-month example is a retail ticket.",
      wrongText: "No. A brake job comeback at 14 months is outside the 12-month labor warranty and is not covered.",
      incompleteText: "The retrieved text says a fleet comeback is decided in Section 9 and does not include the 24-month fleet labor period.",
      notice: "Several retail cards repeat brake job, comeback, 14 months, and covered, and they say not covered. The fleet rule never uses the number 14. It says 24 months.",
      walk: [
        { node_id: "0000", why: "A coverage question starts at the root of the handbook." },
        { node_id: "0006", why: "Whether the brake job is still under warranty is a labor question." },
        { node_id: "0007", why: "The 12-month pages include a 14-month brake example that says not covered. That example is not the fleet rule." },
        { node_id: "0008", why: "Labor exceptions name Section 9 for an open fleet account. Follow that cross-reference." },
        { node_id: "0013", why: "Fleet labor, including a brake job, is 24 months or 24000 miles. Fourteen months is inside it, so the labor is covered." }
      ]
    },
    {
      id: "reman-starter",
      label: "Remanufactured starter, 8 months",
      question: "We sold and installed a remanufactured starter 8 months ago. The starter failed. Is the part covered?",
      need: ["b-reman"],
      phrase: "Parts coverage is 6 months or 6000 miles",
      ref: "Appendix B",
      traps: ["parts-examples", "parts-more", "parts-24", "labor-card"],
      pages: [12, 27],
      rightText: "No. A remanufactured part we supplied is covered for 6 months or 6000 miles on the part. Eight months is outside that, so the part is not covered. Labor is a separate clock and is not what this question asks.",
      wrongText: "Yes. A starter that fails at 8 months is inside the 24-month new-parts warranty, so the part is covered.",
      incompleteText: "The retrieved text says a remanufactured starter is an Appendix B part and does not include the 6-month parts period.",
      notice: "The new-parts examples say a starter at 8 months is covered. They are about new parts. The word remanufactured points at Appendix B, which says 6 months on the part.",
      walk: [
        { node_id: "0000", why: "Start at the handbook. The question asks about a part, not about the labor line." },
        { node_id: "0003", why: "Parts warranty is the section that sets how long a part we sold is covered." },
        { node_id: "0004", why: "New parts are 24 months, and a starter example here is easy to grab. A remanufactured starter is not a new part." },
        { node_id: "0005", why: "Exclusions send remanufactured parts to Appendix B." },
        { node_id: "0009", why: "The remanufactured section says the parts months are not the 24-month period." },
        { node_id: "0017", why: "Appendix B: remanufactured parts we supply are 6 months or 6000 miles on the part. Eight months is outside, so the part is not covered." }
      ]
    },
    {
      id: "diagnostic",
      label: "Diagnostic fee, 3 days later",
      question: "The customer declined the repair and approved it 3 days later. Is the diagnostic fee waived?",
      need: ["diag-waiver-limit"],
      phrase: "Approved it 3 days later is a new visit.",
      ref: "",
      traps: ["diag-waiver-short"],
      pages: [17],
      rightText: "No. The waiver is only for an approval on the same visit, before the vehicle leaves. Approving the repair 3 days later is a new visit, and the $145 diagnostic fee is due.",
      wrongText: "Yes. The diagnostic fee is waived when the customer has approved the recommended repair.",
      incompleteText: "The retrieved text splits the waiver rule, so the same-visit limit is only partly there.",
      notice: "This one is local. The words declined, 3 days later, and waived sit in the same paragraph as the limit. A short sentence on the previous page states the waiver with no limit. Word overlap can find the paragraph that actually decides it.",
      walk: [
        { node_id: "0000", why: "Start at the handbook. The subject is the diagnostic fee." },
        { node_id: "0011", why: "Open diagnostic fees. The fee is $145, and the waiver is the part in dispute." },
        { node_id: "0020", why: "Page 16 says the fee is waived when the customer has approved the repair. That sentence has no time limit." },
        { node_id: "0021", why: "The next node adds the limit: same visit only. An approval 3 days later is not waived." }
      ]
    },
    {
      id: "tow",
      label: "Warranty alternator, highway tow",
      question: "The alternator we installed under warranty failed on the highway and the car was towed back. Do we pay the tow?",
      need: ["d-tow"],
      phrase: "up to $85",
      ref: "Appendix D",
      traps: ["tow-denial", "tow-alternator", "app-a"],
      pages: [23, 29],
      rightText: "Yes, up to $85, for one tow back to the shop. Appendix D overrides the general refusal when a part we supplied fails during an open warranty. This alternator qualifies.",
      wrongText: "No. We do not pay the tow. The customer pays the tow company, including when an alternator we installed fails on the highway.",
      incompleteText: "The retrieved text says towing is reimbursed only as listed in Appendix D and does not include that appendix.",
      notice: "The towing section repeats highway, alternator, installed, warranty, failed, and towed, and it says we do not pay. The $85 rule is in Appendix D and does not use the word highway.",
      walk: [
        { node_id: "0000", why: "Start at the handbook. The subject is who pays the tow." },
        { node_id: "0014", why: "Open towing. This section is where a tow question lands first." },
        { node_id: "0022", why: "The refusal, and the highway alternator example, say we do not pay the tow." },
        { node_id: "0023", why: "The section does not end on that example. It says except as listed in Appendix D." },
        { node_id: "0019", why: "Appendix D pays one tow back to the shop, up to $85, when a part we supplied fails during an open warranty." }
      ]
    },
    {
      id: "late-fee",
      label: "Harbor Route invoice, 10 days",
      question: "Harbor Route fleet account: the invoice is 10 days old and unpaid. Do we add the 1.5 percent late fee?",
      need: ["c-harbor"],
      phrase: "Do not add the 1.5 percent late fee while the invoice is inside the net-30 term.",
      ref: "Appendix C",
      traps: ["pay-card", "pay-retail", "fleet-harbor-noise"],
      pages: [25, 28],
      rightText: "No. Harbor Route is net 30 days with no grace flag. An invoice 10 days old is inside 30 days, so the 1.5 percent late fee is not added. The retail card that says to add the fee does not apply.",
      wrongText: "Yes. Add the 1.5 percent late fee. An invoice that is 10 days old and unpaid is past due.",
      incompleteText: "The retrieved text says fleet invoices are net 30 and the account flag is in Appendix C, and it does not include the Harbor Route row.",
      notice: "The retail late-fee card repeats Harbor Route, 10 days old, unpaid, and add the fee. Harbor Route's own row says net 30 and does not use the number 10.",
      walk: [
        { node_id: "0000", why: "Start at the handbook. The subject is a late fee on an invoice." },
        { node_id: "0015", why: "Open payment terms. Retail and fleet do not share a due date." },
        { node_id: "0024", why: "The retail card says to add the 1.5 percent fee when an invoice is 10 days old and unpaid. It mentions Harbor Route and is still the retail card." },
        { node_id: "0025", why: "Fleet invoices are due 30 days from the invoice date, except as listed in Appendix C. Follow that cross-reference for this account." },
        { node_id: "0018", why: "Harbor Route is net 30 days with no grace flag. An invoice 10 days old is inside the term, so the fee is not added." }
      ]
    }
  ];

  function stem(token) {
    if (token.length > 5 && token.slice(-3) === "ing") return token.slice(0, -3);
    if (token.length > 4 && token.slice(-2) === "ed") return token.slice(0, -2);
    if (token.length > 3 && token.slice(-1) === "s" && token.slice(-2) !== "ss") return token.slice(0, -1);
    return token;
  }

  function tokenize(text) {
    var lower = String(text || "").toLowerCase().replace(/(\d),(\d)/g, "$1$2");
    var found = lower.match(/[a-z0-9]+(?:\.[a-z0-9]+)?/g) || [];
    var out = [];
    var i;
    for (i = 0; i < found.length; i++) {
      var token = found[i];
      if (STOP[token]) continue;
      if (token.length === 1 && !/[0-9]/.test(token)) continue;
      out.push(stem(token));
    }
    return out;
  }

  function buildCorpus(pages) {
    var text = "";
    var clauses = [];
    var pageSpans = [];
    var p;
    var i;
    for (p = 0; p < pages.length; p++) {
      if (text.length) text += "\n\n";
      var pageStart = text.length;
      var paras = pages[p].paragraphs;
      for (i = 0; i < paras.length; i++) {
        if (i > 0) text += "\n\n";
        var start = text.length;
        text += paras[i].text;
        clauses.push({
          id: paras[i].id,
          page: pages[p].page,
          start: start,
          end: text.length,
          text: paras[i].text
        });
      }
      pageSpans.push({ page: pages[p].page, start: pageStart, end: text.length });
    }
    return { text: text, clauses: clauses, pageSpans: pageSpans };
  }

  var CORPUS = buildCorpus(PAGES);
  var CLAUSE_BY_ID = {};
  var c;
  for (c = 0; c < CORPUS.clauses.length; c++) CLAUSE_BY_ID[CORPUS.clauses[c].id] = CORPUS.clauses[c];

  function wordSpans(text) {
    var re = /[A-Za-z0-9]+(?:[.'’][A-Za-z0-9]+)?/g;
    var spans = [];
    var match;
    while ((match = re.exec(text))) {
      spans.push({ start: match.index, end: match.index + match[0].length });
    }
    return spans;
  }

  function pagesOverlapping(start, end) {
    var out = [];
    var i;
    for (i = 0; i < CORPUS.pageSpans.length; i++) {
      var span = CORPUS.pageSpans[i];
      if (span.start < end && start < span.end) out.push(span.page);
    }
    return out;
  }

  function clauseHits(start, end) {
    var hits = [];
    var i;
    for (i = 0; i < CORPUS.clauses.length; i++) {
      var clause = CORPUS.clauses[i];
      if (clause.start < end && start < clause.end) {
        var full = clause.start >= start && clause.end <= end;
        hits.push({
          id: clause.id,
          page: clause.page,
          full: full,
          text: clause.text,
          missing: full ? "" : clause.text.slice(Math.max(0, start > clause.start ? 0 : 0), clause.text.length).slice(Math.max(0, end - clause.start))
        });
      }
    }
    return hits;
  }

  function chunkDocument(chunkWords) {
    var size = Math.max(1, chunkWords | 0);
    var words = wordSpans(CORPUS.text);
    var chunks = [];
    var index = 0;
    var i = 0;
    while (i < words.length) {
      var endWord = Math.min(i + size, words.length);
      var start = words[i].start;
      var sliceEnd = endWord < words.length ? words[endWord].start : CORPUS.text.length;
      while (sliceEnd > start && /\s/.test(CORPUS.text.charAt(sliceEnd - 1))) sliceEnd -= 1;
      var hits = clauseHits(start, sliceEnd);
      chunks.push({
        index: index,
        start: start,
        end: sliceEnd,
        text: CORPUS.text.slice(start, sliceEnd),
        pages: pagesOverlapping(start, sliceEnd),
        words: endWord - i,
        hits: hits
      });
      index += 1;
      i = endWord;
    }
    return chunks;
  }

  function weightsFromCounts(counts, df, n) {
    var weights = {};
    var norm = 0;
    var term;
    for (term in counts) {
      if (!Object.prototype.hasOwnProperty.call(counts, term)) continue;
      var tf = 1 + Math.log(counts[term]);
      var idf = Math.log((n + 1) / ((df[term] || 0) + 1)) + 1;
      var weight = tf * idf;
      weights[term] = weight;
      norm += weight * weight;
    }
    return { weights: weights, norm: Math.sqrt(norm) };
  }

  function countsOf(tokens) {
    var counts = {};
    var i;
    for (i = 0; i < tokens.length; i++) counts[tokens[i]] = (counts[tokens[i]] || 0) + 1;
    return counts;
  }

  function cosine(a, b) {
    if (!a.norm || !b.norm) return 0;
    var dot = 0;
    var term;
    for (term in a.weights) {
      if (Object.prototype.hasOwnProperty.call(a.weights, term) && b.weights[term]) {
        dot += a.weights[term] * b.weights[term];
      }
    }
    return dot / (a.norm * b.norm);
  }

  function rankChunks(question, chunkWords) {
    var chunks = chunkDocument(chunkWords);
    var df = {};
    var prepared = [];
    var i;
    var t;
    for (i = 0; i < chunks.length; i++) {
      var tokens = tokenize(chunks[i].text);
      var seen = {};
      var counts = countsOf(tokens);
      for (t = 0; t < tokens.length; t++) {
        if (!seen[tokens[t]]) {
          seen[tokens[t]] = 1;
          df[tokens[t]] = (df[tokens[t]] || 0) + 1;
        }
      }
      prepared.push({ chunk: chunks[i], counts: counts });
    }
    var n = prepared.length || 1;
    var queryVec = weightsFromCounts(countsOf(tokenize(question)), df, n);
    var ranked = [];
    for (i = 0; i < prepared.length; i++) {
      var vec = weightsFromCounts(prepared[i].counts, df, n);
      ranked.push({
        index: prepared[i].chunk.index,
        start: prepared[i].chunk.start,
        end: prepared[i].chunk.end,
        text: prepared[i].chunk.text,
        pages: prepared[i].chunk.pages,
        words: prepared[i].chunk.words,
        hits: prepared[i].chunk.hits,
        score: cosine(queryVec, vec)
      });
    }
    ranked.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    });
    return ranked;
  }

  function hasPhrase(text, phrase) {
    return !!phrase && String(text).indexOf(phrase) !== -1;
  }

  function splitEdge(text, phrase) {
    if (!phrase || hasPhrase(text, phrase)) return "";
    var min = Math.min(18, phrase.length - 1);
    var i;
    for (i = phrase.length - 1; i >= min; i--) {
      var prefix = phrase.slice(0, i);
      if (text.slice(-prefix.length) === prefix) return phrase.slice(i);
    }
    for (i = 1; i <= phrase.length - min; i++) {
      var suffix = phrase.slice(i);
      if (text.slice(0, suffix.length) === suffix) return phrase.slice(0, i);
    }
    return "";
  }

  function chunkMarks(chunk, question) {
    var marks = [];
    var seen = {};
    function add(kind, text) {
      if (seen[kind]) return;
      seen[kind] = 1;
      marks.push({ kind: kind, text: text });
    }
    var phrase = question.phrase;
    var missingPhrase = splitEdge(chunk.text, phrase);
    var missingRef = question.ref ? splitEdge(chunk.text, question.ref) : "";
    if (hasPhrase(chunk.text, phrase)) {
      add("decisive", "Decisive clause is in this chunk.");
    } else if (missingPhrase) {
      add("cutoff", "Decisive clause was cut off at the chunk boundary. Not in this chunk: " + missingPhrase.trim());
    }
    if (question.ref && hasPhrase(chunk.text, question.ref) && !hasPhrase(chunk.text, phrase)) {
      add("pointer", "This chunk names " + question.ref + ". The clause it points to is not in this chunk.");
    } else if (missingRef) {
      add("cutoff", "A cross-reference was cut off at the chunk boundary. Not in this chunk: " + missingRef.trim());
    }
    if (!hasPhrase(chunk.text, phrase)) {
      var t;
      for (t = 0; t < question.traps.length; t++) {
        var trap = CLAUSE_BY_ID[question.traps[t]];
        if (!trap) continue;
        var sample = trap.text.length > 70 ? trap.text.slice(0, 70) : trap.text;
        var tail = trap.text.length > 70 ? trap.text.slice(-70) : "";
        if (chunk.text.indexOf(sample) !== -1 || (tail && chunk.text.indexOf(tail) !== -1)) {
          add("general", "General rule or a worked example. It repeats the question's words and is not the deciding clause.");
          break;
        }
      }
    }
    return marks;
  }

  function statusFor(question, top) {
    var have = false;
    var sawRef = false;
    var cutOff = false;
    var i;
    for (i = 0; i < top.length; i++) {
      if (hasPhrase(top[i].text, question.phrase)) have = true;
      if (question.ref && hasPhrase(top[i].text, question.ref)) sawRef = true;
      if (splitEdge(top[i].text, question.phrase)) cutOff = true;
      if (question.ref && splitEdge(top[i].text, question.ref)) cutOff = true;
    }
    if (have) return { status: "right", cutOff: false };
    if (sawRef || cutOff) return { status: "incomplete", cutOff: cutOff };
    return { status: "wrong", cutOff: false };
  }

  function answerFor(question, status) {
    if (status === "right") return question.rightText;
    if (status === "incomplete") return question.incompleteText;
    return question.wrongText;
  }

  function decorate(question, ranked, topK) {
    var k = Math.max(1, topK | 0);
    var top = ranked.slice(0, k);
    var i;
    for (i = 0; i < top.length; i++) {
      top[i].rank = i + 1;
      top[i].marks = chunkMarks(top[i], question);
    }
    var judged = statusFor(question, top);
    var decisiveRank = 0;
    var r;
    for (r = 0; r < top.length; r++) {
      if (hasPhrase(top[r].text, question.phrase)) {
        decisiveRank = r + 1;
        break;
      }
    }
    var hitIds = [];
    for (i = 0; i < top.length; i++) {
      var h;
      for (h = 0; h < top[i].hits.length; h++) {
        if (top[i].hits[h].full && hitIds.indexOf(top[i].hits[h].id) === -1) hitIds.push(top[i].hits[h].id);
      }
    }
    return {
      id: question.id,
      label: question.label,
      question: question.question,
      status: judged.status,
      cutOff: judged.cutOff,
      missing: judged.status !== "right",
      decisiveRank: decisiveRank,
      phrase: question.phrase,
      answer: answerFor(question, judged.status),
      treeAnswer: question.rightText,
      pages: question.pages.slice(),
      notice: question.notice,
      walk: question.walk,
      need: question.need.slice(),
      ref: question.ref,
      chunks: top,
      hitIds: hitIds,
      chunkCount: ranked.length
    };
  }

  function questionById(id) {
    var i;
    for (i = 0; i < QUESTIONS.length; i++) {
      if (QUESTIONS[i].id === id) return QUESTIONS[i];
    }
    return null;
  }

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9.]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function matchPreset(text) {
    var key = normalize(text);
    var i;
    for (i = 0; i < QUESTIONS.length; i++) {
      if (normalize(QUESTIONS[i].question) === key) return QUESTIONS[i];
    }
    return null;
  }

  function verdictFor(id, chunkWords, topK) {
    var question = questionById(id);
    var ranked = rankChunks(question.question, chunkWords);
    return decorate(question, ranked, topK);
  }

  function tally(chunkWords, topK) {
    var rows = [];
    var counts = { right: 0, wrong: 0, incomplete: 0 };
    var i;
    for (i = 0; i < QUESTIONS.length; i++) {
      var row = verdictFor(QUESTIONS[i].id, chunkWords, topK);
      rows.push({ id: row.id, label: row.label, status: row.status, cutOff: row.cutOff });
      counts[row.status] += 1;
    }
    return { rows: rows, counts: counts, treeRight: QUESTIONS.length };
  }

  function flatten(tree) {
    var out = [];
    function visit(row, depth) {
      out.push({ node: row, depth: depth });
      var kids = row.nodes || [];
      var i;
      for (i = 0; i < kids.length; i++) visit(kids[i], depth + 1);
    }
    visit(tree, 0);
    return out;
  }

  function findNode(id) {
    var rows = flatten(TREE);
    var i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].node.node_id === id) return rows[i].node;
    }
    return null;
  }

  function scoreNodes(question) {
    var rows = flatten(TREE);
    var df = {};
    var prepared = [];
    var i;
    var t;
    for (i = 0; i < rows.length; i++) {
      var blob = rows[i].node.title + " " + rows[i].node.summary;
      var tokens = tokenize(blob);
      var seen = {};
      var counts = countsOf(tokens);
      for (t = 0; t < tokens.length; t++) {
        if (!seen[tokens[t]]) {
          seen[tokens[t]] = 1;
          df[tokens[t]] = (df[tokens[t]] || 0) + 1;
        }
      }
      prepared.push({ row: rows[i], counts: counts, blob: blob });
    }
    var n = prepared.length || 1;
    var queryVec = weightsFromCounts(countsOf(tokenize(question)), df, n);
    var ranked = [];
    for (i = 0; i < prepared.length; i++) {
      ranked.push({
        node_id: prepared[i].row.node.node_id,
        title: prepared[i].row.node.title,
        summary: prepared[i].row.node.summary,
        start_index: prepared[i].row.node.start_index,
        end_index: prepared[i].row.node.end_index,
        depth: prepared[i].row.depth,
        score: cosine(queryVec, weightsFromCounts(prepared[i].counts, df, n))
      });
    }
    ranked.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.node_id < b.node_id ? -1 : 1;
    });
    return ranked;
  }

  function ask(text, chunkWords, topK) {
    var preset = matchPreset(text);
    if (preset) {
      var verdict = verdictFor(preset.id, chunkWords, topK);
      verdict.custom = false;
      verdict.nodes = scoreNodes(preset.question);
      return verdict;
    }
    var ranked = rankChunks(text, chunkWords);
    var k = Math.max(1, topK | 0);
    var top = ranked.slice(0, k);
    var i;
    for (i = 0; i < top.length; i++) {
      top[i].rank = i + 1;
      top[i].marks = [];
    }
    return {
      custom: true,
      question: text,
      chunks: top,
      nodes: scoreNodes(text),
      chunkCount: ranked.length,
      status: null
    };
  }

  function pageByNumber(page) {
    var i;
    for (i = 0; i < PAGES.length; i++) {
      if (PAGES[i].page === page) return PAGES[i];
    }
    return null;
  }

  function pageWordCount(page) {
    var row = pageByNumber(page);
    if (!row) return 0;
    var text = row.paragraphs.map(function (item) { return item.text; }).join(" ");
    var words = text.match(/[A-Za-z0-9]+/g);
    return words ? words.length : 0;
  }

  globalThis.TreeChunk = {
    PAGES: PAGES,
    TREE: TREE,
    QUESTIONS: QUESTIONS,
    CHUNK_SIZES: [80, 160, 320],
    TOP_K: [3, 5, 8],
    DEFAULT_CHUNK_WORDS: 80,
    DEFAULT_TOP_K: 3,
    PAGE_COUNT: PAGES.length,
    handbookText: CORPUS.text,
    tokenize: tokenize,
    chunkDocument: chunkDocument,
    verdictFor: verdictFor,
    tally: tally,
    ask: ask,
    scoreNodes: scoreNodes,
    findNode: findNode,
    flatten: flatten,
    pageByNumber: pageByNumber,
    pageWordCount: pageWordCount,
    clauseById: function (id) { return CLAUSE_BY_ID[id] || null; }
  };
})();
