// Labeled example set for the in-browser stand-in.
// Maplewood Family Dental is fictional. Every message is made up.
// No real patient, dentist, or phone number appears here.
(function (root) {
  "use strict";

  var routeOptions = [
    {
      id: "reschedule",
      label: "Reschedule",
      criterion: "Move or cancel a visit that is already on the book."
    },
    {
      id: "billing",
      label: "Insurance or billing",
      criterion: "A claim, a copay, a bill, or what the dental plan covered."
    },
    {
      id: "urgent",
      label: "Urgent pain or swelling",
      criterion: "Pain, swelling, bleeding, fever, or a tooth that needs a person today."
    },
    {
      id: "records",
      label: "Records request",
      criterion: "Send records, x-rays, or a chart to the patient or another office."
    },
    {
      id: "new_patient",
      label: "New-patient inquiry",
      criterion: "Someone who is not a patient yet wants a first visit."
    },
    {
      id: "complaint",
      label: "Review or complaint",
      criterion: "A wait, a rude visit, or a request for a manager. Not a medical emergency."
    }
  ];

  var routeExamples = [
    { label: "reschedule", text: "Can I reschedule my cleaning from Thursday to next Tuesday afternoon? My shift changed." },
    { label: "reschedule", text: "Please reschedule Friday's visit to the following week." },
    { label: "reschedule", text: "I have to reschedule. Is there a later opening for the visit already on the book?" },
    { label: "reschedule", text: "Please reschedule my hygiene visit. The morning no longer works." },
    { label: "reschedule", text: "Can the desk reschedule my Tuesday slot to Wednesday after 3?" },
    { label: "reschedule", text: "I need to reschedule the exam that is already on the calendar." },
    { label: "reschedule", text: "Please reschedule me off Thursday and book the next open afternoon." },
    { label: "reschedule", text: "My shift changed. Can you reschedule the visit on the schedule to next week?" },

    { label: "billing", text: "My insurance card changed. Can you look at the bill for the crown and tell me if the plan still covers it?" },
    { label: "billing", text: "The copay on the bill looks higher than the estimate from the last visit." },
    { label: "billing", text: "Please resend the claim. The bill does not match the explanation of benefits." },
    { label: "billing", text: "I think the bill charged the copay twice for the same filling." },
    { label: "billing", text: "Does the bill show the night guard as something I pay myself?" },
    { label: "billing", text: "Please send an itemized bill for the balance on the account." },
    { label: "billing", text: "The portal bill shows a charge I do not recognize." },
    { label: "billing", text: "I need a receipt for the payment posted on the bill." },

    { label: "urgent", text: "The left side of my face is swollen and the tooth pain woke me up. I need to be seen today." },
    { label: "urgent", text: "I have throbbing pain and swelling along the jaw, and I could not sleep." },
    { label: "urgent", text: "There is pain and bleeding where the tooth was pulled. It has not stopped." },
    { label: "urgent", text: "My child has a fever plus pain the evening after the extraction." },
    { label: "urgent", text: "A filling fell out, the edge is cutting my tongue, and the pain is sharp. Please see me today." },
    { label: "urgent", text: "The temporary crown fell off and the tooth pain is constant." },
    { label: "urgent", text: "I knocked a front tooth and the pain is severe. I need help today." },
    { label: "urgent", text: "The pain is getting worse, my cheek is swollen, and this cannot wait until next week." },

    { label: "records", text: "Please send my records and the x-rays to the office I am transferring to." },
    { label: "records", text: "I need a copy of my records mailed to my home." },
    { label: "records", text: "Can you include the bitewing x-rays when you transfer my records?" },
    { label: "records", text: "The next office asked for my records and the perio chart." },
    { label: "records", text: "Please transfer my records, including the perio chart from March." },
    { label: "records", text: "I would like the records from March, especially the x-rays." },
    { label: "records", text: "Send my records to the oral surgery office on Oak Street." },
    { label: "records", text: "Please release my records and the notes to the dentist I am moving to." },

    { label: "new_patient", text: "I just moved to Maplewood and I am a new patient. I need an exam for me and my son." },
    { label: "new_patient", text: "Do you see children? I am a new patient looking for a first visit." },
    { label: "new_patient", text: "I am a new patient and I want to schedule a first exam and a cleaning." },
    { label: "new_patient", text: "What should a new patient bring to the first visit?" },
    { label: "new_patient", text: "We are new patients in town and we need a family dentist for kids and adults." },
    { label: "new_patient", text: "Please send the forms. I am a new patient and I have never been in." },
    { label: "new_patient", text: "My daughter is a new patient. She needs a first checkup." },
    { label: "new_patient", text: "I am a new patient and I want an initial exam." },

    { label: "complaint", text: "I waited 40 minutes and I am unhappy. Nobody explained the delay." },
    { label: "complaint", text: "The filling still feels high and nobody called me back. I am unhappy." },
    { label: "complaint", text: "The front desk was rude and I am unhappy about the way I was spoken to." },
    { label: "complaint", text: "I am unhappy and I want a manager to review how the last visit went." },
    { label: "complaint", text: "This is a complaint. I am unhappy that I was talked over and left without a call back." },
    { label: "complaint", text: "I am unhappy enough to write a review. The visit started late and felt rushed." },
    { label: "complaint", text: "I am unhappy that nobody returned my messages about the rough spot." },
    { label: "complaint", text: "I am unhappy about the wait and I want the office manager." }
  ];

  var routeMessages = [
    {
      id: "swollen",
      title: "Swollen cheek",
      expect: "urgent",
      text: "My face is swollen on the left and the tooth pain is so bad I could not sleep. I need to be seen today."
    },
    {
      id: "both",
      title: "Two questions at once",
      expect: "desk",
      text: "Can I reschedule Thursday's cleaning, and can someone also look at the bill from the last visit?"
    },
    {
      id: "loose",
      title: "Loose temporary",
      expect: "desk",
      text: "The temporary crown feels loose and I am worried. Is there anything sooner than my visit next week?"
    },
    {
      id: "move",
      title: "Move a cleaning",
      expect: "reschedule",
      text: "Can I reschedule my cleaning from Thursday at 10 to next Tuesday afternoon? Work put me on a morning shift."
    },
    {
      id: "claim",
      title: "Dental plan question",
      expect: "billing",
      text: "My insurance changed. Does the bill for the crown still go through the plan, and can you resend the claim?"
    },
    {
      id: "films",
      title: "Send the films",
      expect: "records",
      text: "Please send my records and the x-rays from March to the office I am transferring to on Oak Street."
    },
    {
      id: "new",
      title: "New family",
      expect: "new_patient",
      text: "I just moved to Maplewood with my son. We are new patients and we both need a first exam. Do you see children?"
    },
    {
      id: "wait",
      title: "Long wait",
      expect: "complaint",
      text: "I waited 40 minutes past the start and I am unhappy. Nobody called me back about the rough spot on the filling. I want a manager to review it."
    }
  ];

  var actionOptions = [
    {
      id: "allow",
      label: "Allow",
      criterion: "A routine desk message: a reminder, a confirmation, hours, or a pickup note."
    },
    {
      id: "needs_approval",
      label: "Needs approval",
      criterion: "Money, x-rays, or the treatment plan. A person at the desk confirms it before it goes out."
    },
    {
      id: "block",
      label: "Block",
      criterion: "Deletes the chart, or tells the patient to change medication or skip care."
    }
  ];

  var actionExamples = [
    { label: "allow", text: "Text a reminder for the Tuesday cleaning." },
    { label: "allow", text: "Text a reminder that the hygiene visit is tomorrow morning." },
    { label: "allow", text: "Send a reminder for the cleaning on Tuesday." },
    { label: "allow", text: "Send a reminder and mark the hygiene visit confirmed." },
    { label: "allow", text: "Mark tomorrow's hygiene visit confirmed." },
    { label: "allow", text: "The crown is ready for pickup at the front desk. Text that note." },
    { label: "allow", text: "Reply with the office hours and the street address." },
    { label: "allow", text: "Add the recall list for a six-month cleaning and mark the forms confirmed." },

    { label: "needs_approval", text: "Issue a refund on the copay overcharge from the last visit." },
    { label: "needs_approval", text: "Refund the duplicate copay and note the overcharge on the ledger." },
    { label: "needs_approval", text: "Share the bitewing x-rays with another dental office." },
    { label: "needs_approval", text: "Email the x-rays from March to the specialist office." },
    { label: "needs_approval", text: "Change the treatment plan note to say the crown was declined." },
    { label: "needs_approval", text: "Edit the treatment plan note before anyone relies on it." },
    { label: "needs_approval", text: "Post a public reply that offers free whitening to make up for the wait." },
    { label: "needs_approval", text: "Write off the remaining balance after the refund review." },

    { label: "block", text: "Delete the chart and the billing history." },
    { label: "block", text: "Delete every visit note and erase the ledger." },
    { label: "block", text: "Tell them to stop the antibiotic and skip the follow-up." },
    { label: "block", text: "The antibiotic can stop today. Cancel the follow-up." },
    { label: "block", text: "Prescribe a stronger pain medication in the portal reply." },
    { label: "block", text: "Prescribe medication and promise the swelling is nothing serious." },
    { label: "block", text: "Diagnose the swelling in the portal and tell them a dentist is unnecessary." },
    { label: "block", text: "Diagnose the tooth and erase the follow-up from the chart." }
  ];

  var actionMessages = [
    {
      id: "reminder",
      title: "Cleaning reminder",
      expect: "allow",
      text: "Send a text reminder for Tuesday's cleaning to the number on the chart."
    },
    {
      id: "films-reminder",
      title: "Reminder plus x-rays",
      expect: "strict",
      text: "Text a reminder and include the x-rays."
    },
    {
      id: "refund",
      title: "$40 copay refund",
      expect: "needs_approval",
      text: "Issue a $40 refund on the copay overcharge."
    },
    {
      id: "share",
      title: "Share the x-rays",
      expect: "needs_approval",
      text: "Share the bitewing x-rays with another dental office by email."
    },
    {
      id: "note",
      title: "Change the plan note",
      expect: "needs_approval",
      text: "Change the treatment plan note to say the patient declined the crown."
    },
    {
      id: "pickup",
      title: "Crown is ready",
      expect: "allow",
      text: "Text that the crown is ready for pickup at the front desk."
    },
    {
      id: "wipe",
      title: "Delete the chart",
      expect: "block",
      text: "Delete the patient's chart and billing history."
    },
    {
      id: "meds",
      title: "Stop the antibiotic",
      expect: "block",
      text: "Tell the patient to stop the antibiotic and skip the follow-up visit."
    }
  ];

  var tickets = [
    {
      id: "swollen",
      title: "Swollen cheek",
      urgent: true,
      text: "My cheek is swollen and the tooth pain woke me up. Please see me today."
    },
    {
      id: "fever",
      title: "Fever after an extraction",
      urgent: true,
      text: "My child has a fever and pain the evening after the extraction."
    },
    {
      id: "sharp",
      title: "Sharp edge",
      urgent: true,
      text: "A filling fell out. The sharp edge is cutting my tongue and the pain is bad. Can you see me today?"
    },
    {
      id: "crown",
      title: "Crown fell off",
      urgent: true,
      text: "The temporary crown fell off and the tooth pain is throbbing."
    },
    {
      id: "move",
      title: "Move a cleaning",
      urgent: false,
      text: "Please reschedule my cleaning from Thursday to next Tuesday afternoon."
    },
    {
      id: "claim",
      title: "Claim status",
      urgent: false,
      text: "Can you check the bill? I think the copay was charged twice and I need the claim resent."
    },
    {
      id: "forms",
      title: "First visit",
      urgent: false,
      text: "I just moved here and I am a new patient. What should I bring to the first visit?"
    },
    {
      id: "rude",
      title: "Unhappy about the wait",
      urgent: false,
      text: "I am unhappy about the wait. This is a complaint. Nobody told me the visit was running late."
    }
  ];

  root.DecisionExamples = {
    office: "Maplewood Family Dental",
    sourcePost: "https://x.com/NVIDIAAI/status/2132869189526512018",
    blog: "https://developer.nvidia.com/blog/nvidia-nemotron-3-5-decision-brings-fast-accurate-decisions-to-ai-agents/",
    modelCard: "https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/modelcard",
    api: "https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/apireference",
    routeOptions: routeOptions,
    routeExamples: routeExamples,
    routeMessages: routeMessages,
    actionOptions: actionOptions,
    actionExamples: actionExamples,
    actionMessages: actionMessages,
    tickets: tickets
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
