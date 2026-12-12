/* Hand-written illustration of LangExtract-style extraction.
   No model is called. Spans are slices of the email text. */
(function () {
  var FIELDS = [
    { id: "contact_name", label: "Contact name" },
    { id: "event_type", label: "Event type" },
    { id: "date", label: "Date" },
    { id: "guest_count", label: "Guest count" },
    { id: "budget", label: "Budget" },
    { id: "catering_bar", label: "Catering and bar" },
    { id: "special_requests", label: "Special requests" }
  ];

  function ex(field, extractionText, sheet, attributes, role, hint) {
    return {
      field: field,
      extractionText: extractionText,
      sheet: sheet,
      attributes: attributes || "",
      role: role || "value",
      hint: hint || ""
    };
  }

  function locate(text, needle, nth) {
    var want = nth || 0;
    var from = 0;
    var count = 0;
    var found = -1;
    while (from <= text.length) {
      var at = text.indexOf(needle, from);
      if (at < 0) break;
      if (count === want) found = at;
      count += 1;
      from = at + 1;
    }
    if (found < 0) {
      throw new Error("Missing span " + JSON.stringify(needle));
    }
    return {
      start_pos: found,
      end_pos: found + needle.length,
      occurrences: count
    };
  }

  var priya = [
    "Hi Foxglove,",
    "",
    "I'm Priya Nandakumar. My partner and I hope to hold our wedding reception in the barn on Saturday, September 18, 2027. We are thinking 90 guests. Our budget for the venue is $7,500. We would like the in-house dinner and a beer-and-wine bar. One guest will need a ramp at the garden entrance.",
    "",
    "Thank you,",
    "Priya"
  ].join("\n");

  var jonah = [
    "Hello,",
    "",
    "Jonah Hale here. We might want the whole property for a wedding weekend, sometime from Friday, May 7, 2027 through Sunday, May 9, 2027. Headcount is maybe 120ish people, could be less if the cousins bail. Money-wise we can do about $12,000 all in for the weekend. Catering is still open: we may bring a taco truck and we definitely want a full bar. If the hayloft is free, my brother plays fiddle and would love 20 minutes up there.",
    "",
    "Jonah"
  ].join("\n");

  var elena = [
    "Hi there,",
    "",
    "This is Elena Voss. We want a small wedding on Saturday, June 12, 2027, about 60 people. Scratch that — the 12th is my sister's shower. Can we do Saturday, June 19, 2027 instead? Same headcount. Venue budget is $5,000. We'll do cake and coffee only, no bar. My grandmother will need a chair in the shade during the ceremony.",
    "",
    "Elena"
  ].join("\n");

  var marcus = [
    "Hey Foxglove Barn,",
    "",
    "Marcus Bell. This is a corporate offsite, not a wedding — a planning retreat for our co-op. The date is Thursday, October 14, 2027. We'll be 28 people. Budget is $85 a head, so I'm not sure what that means for a venue fee. Lunch and coffee is enough, and no alcohol. We need the long table set as a workshop, with a screen if you have one.",
    "",
    "Thanks,",
    "Marcus"
  ].join("\n");

  var sam = [
    "Good morning,",
    "",
    "Sam Okonkwo writing. We would love the barn for an anniversary dinner on Friday, August 6, 2027. Around 40 guests. We are bringing our own caterer and just need the kitchen for plating, plus a cider bar if that is allowed. Please hold a corner for a record player. My uncle's collection is the entertainment.",
    "",
    "Sam"
  ].join("\n");

  var willa = [
    "Hi! Willa Perez. An elopement plus lunch for whoever can come — maybe 18, maybe 25. We are flexible on the day: either Saturday, April 3, 2027 or Saturday, April 10, 2027. We don't have a budget yet. Could you do a simple cake and lemonade, no bar? The only must-have is a dry place for the dog, because the ring bearer is a collie.",
    "",
    "Willa"
  ].join("\n");

  var emails = [
    {
      id: "elena",
      from: "Elena Voss",
      subject: "Small wedding, date change",
      tease: "Date changes mid-email",
      focus: "date",
      text: elena,
      lesson: "The note books Saturday, June 12, then takes it back and asks for Saturday, June 19. With grounding off, nothing is highlighted, so the first date can sit in the sheet and look final. Grounding does not erase a date that is really in the text. It shows which sentence the value came from. Zero or one example keeps June 12. Three examples use June 19, because an example taught a corrected date. June 12 stays on screen, struck through, as the retracted span.",
      passes: {
        "0": [
          ex("contact_name", "Elena Voss", "Elena Voss", 'name: "Elena Voss"'),
          ex("event_type", "small wedding", "small wedding", 'value: "small wedding"'),
          ex("date", "Saturday, June 12, 2027", "Saturday, June 12, 2027", 'text: "Saturday, June 12, 2027"', "value", "The next sentence moves the event to Saturday, June 19, 2027. This pass kept the first date."),
          ex("date", "Saturday, June 19, 2027", "", "", "unused"),
          ex("guest_count", "about 60 people", "about 60 people", 'text: "about 60 people"'),
          ex("budget", "$5,000", "$5,000", 'text: "$5,000"'),
          ex("catering_bar", "cake and coffee only, no bar", "cake and coffee only, no bar", 'text: "cake and coffee only, no bar"'),
          ex("special_requests", "a chair in the shade", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Elena Voss", "Elena Voss", 'name: "Elena Voss"'),
          ex("event_type", "small wedding", "wedding", 'value: "wedding"'),
          ex("date", "Saturday, June 12, 2027", "2027-06-12", 'start: "2027-06-12"', "value", "Normalized like the example's single date. The example had no correction, so this is still the first Saturday."),
          ex("date", "Saturday, June 19, 2027", "", "", "unused"),
          ex("guest_count", "about 60 people", "60", 'count: "60", approximate: "false"', "value", "The span says about 60 people. The example count was exact, so the hedge was dropped."),
          ex("budget", "$5,000", "$5,000 total", 'amount: "5000", unit: "total", currency: "USD"'),
          ex("catering_bar", "cake and coffee only, no bar", "cake and coffee; no bar", 'food: "cake and coffee", bar: "none"'),
          ex("special_requests", "a chair in the shade", "chair in the shade", 'note: "chair in the shade"')
        ],
        "3": [
          ex("contact_name", "Elena Voss", "Elena Voss", 'name: "Elena Voss"'),
          ex("event_type", "small wedding", "wedding", 'value: "wedding"'),
          ex("date", "Saturday, June 19, 2027", "2027-06-19", 'start: "2027-06-19"', "value", "The booking date is the Saturday the writer asked for after the change."),
          ex("date", "Saturday, June 12, 2027", "", "", "retracted"),
          ex("guest_count", "about 60 people", "about 60", 'count: "60", approximate: "true"'),
          ex("budget", "$5,000", "$5,000 total", 'amount: "5000", unit: "total", currency: "USD"'),
          ex("catering_bar", "cake and coffee only, no bar", "cake and coffee; no bar", 'food: "cake and coffee", bar: "none"'),
          ex("special_requests", "a chair in the shade", "chair in the shade", 'note: "chair in the shade"')
        ]
      }
    },
    {
      id: "sam",
      from: "Sam Okonkwo",
      subject: "Anniversary dinner in August",
      tease: "Never states a budget",
      focus: "budget",
      text: sam,
      lesson: "This note never states a budget. With grounding off, the budget cell still reads $6,500 total, the same weight as a figure the writer did state. Those characters are not in the email. With grounding on, char_interval is empty and the cell is not filled, at 0, 1, and 3 examples. Worked examples change how the stated fields are shaped. They do not supply a number the writer never wrote.",
      reject: {
        field: "budget",
        kind: "invented",
        sheet: "$6,500 total",
        absent: ["$6,500", "6500", "6,500", "budget"]
      },
      passes: {
        "0": [
          ex("contact_name", "Sam Okonkwo", "Sam Okonkwo", 'name: "Sam Okonkwo"'),
          ex("event_type", "anniversary dinner", "anniversary dinner", 'text: "anniversary dinner"'),
          ex("date", "Friday, August 6, 2027", "Friday, August 6, 2027", 'text: "Friday, August 6, 2027"'),
          ex("guest_count", "Around 40 guests", "Around 40 guests", 'text: "Around 40 guests"'),
          ex("catering_bar", "a cider bar", "a cider bar", 'text: "a cider bar"'),
          ex("catering_bar", "our own caterer", "", "", "unused"),
          ex("special_requests", "a record player", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Sam Okonkwo", "Sam Okonkwo", 'name: "Sam Okonkwo"'),
          ex("event_type", "anniversary dinner", "anniversary dinner", 'value: "anniversary dinner"'),
          ex("date", "Friday, August 6, 2027", "2027-08-06", 'start: "2027-08-06"'),
          ex("guest_count", "Around 40 guests", "40", 'count: "40", approximate: "false"', "value", "The span says Around 40 guests. The example count was exact, so the hedge was dropped."),
          ex("catering_bar", "our own caterer", "own caterer; cider bar", 'food: "own caterer", bar: "cider"'),
          ex("catering_bar", "a cider bar", "own caterer; cider bar", ""),
          ex("special_requests", "a record player", "record player", 'note: "record player"')
        ],
        "3": [
          ex("contact_name", "Sam Okonkwo", "Sam Okonkwo", 'name: "Sam Okonkwo"'),
          ex("event_type", "anniversary dinner", "anniversary dinner", 'value: "anniversary dinner"'),
          ex("date", "Friday, August 6, 2027", "2027-08-06", 'start: "2027-08-06"'),
          ex("guest_count", "Around 40 guests", "about 40", 'count: "40", approximate: "true"'),
          ex("catering_bar", "our own caterer", "own caterer; kitchen for plating; cider bar", 'food: "own caterer", bar: "cider"'),
          ex("catering_bar", "the kitchen for plating", "own caterer; kitchen for plating; cider bar", ""),
          ex("catering_bar", "a cider bar", "own caterer; kitchen for plating; cider bar", ""),
          ex("special_requests", "a corner for a record player", "record player in a corner", 'note: "record player in a corner"')
        ]
      }
    },
    {
      id: "marcus",
      from: "Marcus Bell",
      subject: "Planning retreat, price per head",
      tease: "Budget is per head",
      focus: "budget",
      text: marcus,
      lesson: "The only money sentence is $85 a head. With grounding off, the budget cell reads $2,380 total. That is 28 times 85, and the email never writes it. Grounding on refuses $2,380 because it has no span. The grounded budget then follows the examples: the characters $85, then $85 recorded as a total because the only example was a total, then $85 per guest once an example uses a per-head price.",
      reject: {
        field: "budget",
        kind: "invented",
        sheet: "$2,380 total",
        absent: ["$2,380", "2380", "2,380"]
      },
      passes: {
        "0": [
          ex("contact_name", "Marcus Bell", "Marcus Bell", 'name: "Marcus Bell"'),
          ex("event_type", "a planning retreat", "a planning retreat", 'text: "a planning retreat"'),
          ex("date", "Thursday, October 14, 2027", "Thursday, October 14, 2027", 'text: "Thursday, October 14, 2027"'),
          ex("guest_count", "28 people", "28 people", 'text: "28 people"'),
          ex("budget", "$85", "$85", 'text: "$85"', "value", "The span stops before a head."),
          ex("budget", "a head", "", "", "unused"),
          ex("catering_bar", "Lunch and coffee", "Lunch and coffee", 'text: "Lunch and coffee"'),
          ex("catering_bar", "no alcohol", "", "", "unused"),
          ex("special_requests", "the long table set as a workshop, with a screen if you have one", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Marcus Bell", "Marcus Bell", 'name: "Marcus Bell"'),
          ex("event_type", "a planning retreat", "planning retreat", 'value: "planning retreat"'),
          ex("date", "Thursday, October 14, 2027", "2027-10-14", 'start: "2027-10-14"'),
          ex("guest_count", "28 people", "28", 'count: "28", approximate: "false"'),
          ex("budget", "$85 a head", "$85 total", 'amount: "85", unit: "total", currency: "USD"', "value", "The span says a head. The only example used a total, so the attribute says total."),
          ex("catering_bar", "Lunch and coffee is enough, and no alcohol", "lunch and coffee; no alcohol", 'food: "lunch and coffee", bar: "none"'),
          ex("special_requests", "the long table set as a workshop, with a screen if you have one", "workshop table and a screen", 'note: "workshop table and a screen"')
        ],
        "3": [
          ex("contact_name", "Marcus Bell", "Marcus Bell", 'name: "Marcus Bell"'),
          ex("event_type", "a planning retreat", "corporate retreat", 'value: "corporate retreat"'),
          ex("date", "Thursday, October 14, 2027", "2027-10-14", 'start: "2027-10-14"'),
          ex("guest_count", "28 people", "28", 'count: "28", approximate: "false"'),
          ex("budget", "$85 a head", "$85 per guest", 'amount: "85", unit: "per guest", currency: "USD"'),
          ex("catering_bar", "Lunch and coffee is enough, and no alcohol", "lunch and coffee; no alcohol", 'food: "lunch and coffee", bar: "none"'),
          ex("special_requests", "the long table set as a workshop, with a screen if you have one", "workshop table and a screen", 'note: "workshop table and a screen"')
        ]
      }
    },
    {
      id: "jonah",
      from: "Jonah Hale",
      subject: "Wedding weekend, rough headcount",
      tease: "A range, and maybe 120ish people",
      focus: "date",
      text: jonah,
      lesson: "The note gives Friday, May 7 and Sunday, May 9 separately, and the headcount says maybe 120ish people. With grounding off, the date cell is always the composed phrase May 7–9, 2027. That phrase is not a continuous span. Guest wording still follows the example count, but no span is shown. Grounding on refuses the composed date. Zero examples keep the Friday and the words maybe 120ish people. Three examples keep both dates and mark the count as approximate.",
      reject: {
        field: "date",
        kind: "composed",
        sheet: "May 7–9, 2027",
        absent: ["May 7–9", "May 7-9"]
      },
      passes: {
        "0": [
          ex("contact_name", "Jonah Hale", "Jonah Hale", 'name: "Jonah Hale"'),
          ex("event_type", "wedding weekend", "wedding weekend", 'text: "wedding weekend"'),
          ex("date", "Friday, May 7, 2027", "Friday, May 7, 2027", 'text: "Friday, May 7, 2027"', "value", "The note also says Sunday, May 9, 2027. This pass kept the opening Friday."),
          ex("date", "Sunday, May 9, 2027", "", "", "unused"),
          ex("guest_count", "maybe 120ish people", "maybe 120ish people", 'text: "maybe 120ish people"'),
          ex("budget", "about $12,000 all in", "about $12,000 all in", 'text: "about $12,000 all in"'),
          ex("catering_bar", "a taco truck", "a taco truck", 'text: "a taco truck"'),
          ex("catering_bar", "a full bar", "", "", "unused"),
          ex("special_requests", "my brother plays fiddle and would love 20 minutes up there", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Jonah Hale", "Jonah Hale", 'name: "Jonah Hale"'),
          ex("event_type", "wedding weekend", "wedding", 'value: "wedding"', "value", "The span says wedding weekend. The example's event was a single wedding day."),
          ex("date", "Friday, May 7, 2027", "2027-05-07", 'start: "2027-05-07"', "value", "The example had one date, so Sunday, May 9, 2027 is not on the sheet."),
          ex("date", "Sunday, May 9, 2027", "", "", "unused"),
          ex("guest_count", "maybe 120ish people", "120", 'count: "120", approximate: "false"', "value", "The span says maybe 120ish. The example count was exact, so approximate is false."),
          ex("budget", "about $12,000 all in", "$12,000 total", 'amount: "12000", unit: "total", currency: "USD"'),
          ex("catering_bar", "a taco truck", "taco truck; full bar", 'food: "taco truck", bar: "full"'),
          ex("catering_bar", "a full bar", "taco truck; full bar", ""),
          ex("special_requests", "my brother plays fiddle and would love 20 minutes up there", "fiddle, 20 minutes", 'note: "fiddle, 20 minutes"')
        ],
        "3": [
          ex("contact_name", "Jonah Hale", "Jonah Hale", 'name: "Jonah Hale"'),
          ex("event_type", "wedding weekend", "wedding weekend", 'value: "wedding weekend"'),
          ex("date", "Friday, May 7, 2027", "2027-05-07 to 2027-05-09", 'start: "2027-05-07", end: "2027-05-09"'),
          ex("date", "Sunday, May 9, 2027", "2027-05-07 to 2027-05-09", 'start: "2027-05-07", end: "2027-05-09"'),
          ex("guest_count", "maybe 120ish people", "about 120", 'count: "120", approximate: "true"'),
          ex("budget", "about $12,000 all in", "$12,000 total", 'amount: "12000", unit: "total", currency: "USD"'),
          ex("catering_bar", "a taco truck", "guest taco truck; full bar", 'food: "guest taco truck", bar: "full"'),
          ex("catering_bar", "a full bar", "guest taco truck; full bar", ""),
          ex("special_requests", "my brother plays fiddle and would love 20 minutes up there", "fiddle in the hayloft, about 20 minutes", 'note: "fiddle in the hayloft, about 20 minutes"')
        ]
      }
    },
    {
      id: "willa",
      from: "Willa Perez",
      subject: "Elopement, two possible Saturdays",
      tease: "Two dates, and no budget yet",
      focus: "budget",
      text: willa,
      lesson: "The note offers two Saturdays, a guest range, and the sentence We don't have a budget yet. With grounding off, the budget cell reads $4,000 total. The email never writes $4,000. Grounding on refuses it. Zero examples keep only April 3 and maybe 18, and skip the not-yet sentence. Three examples keep both Saturdays, the guest range, and that sentence as the budget: not stated.",
      reject: {
        field: "budget",
        kind: "invented",
        sheet: "$4,000 total",
        absent: ["$4,000", "4000", "4,000"]
      },
      passes: {
        "0": [
          ex("contact_name", "Willa Perez", "Willa Perez", 'name: "Willa Perez"'),
          ex("event_type", "elopement", "elopement", 'text: "elopement"'),
          ex("date", "Saturday, April 3, 2027", "Saturday, April 3, 2027", 'text: "Saturday, April 3, 2027"', "value", "The note also offers Saturday, April 10, 2027. This pass kept the first Saturday."),
          ex("date", "Saturday, April 10, 2027", "", "", "unused"),
          ex("guest_count", "maybe 18", "maybe 18", 'text: "maybe 18"'),
          ex("guest_count", "maybe 25", "", "", "unused"),
          ex("budget", "We don't have a budget yet", "", "", "unused"),
          ex("catering_bar", "a simple cake and lemonade", "a simple cake and lemonade", 'text: "a simple cake and lemonade"'),
          ex("catering_bar", "no bar", "", "", "unused"),
          ex("special_requests", "a dry place for the dog", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Willa Perez", "Willa Perez", 'name: "Willa Perez"'),
          ex("event_type", "elopement", "elopement", 'value: "elopement"'),
          ex("date", "Saturday, April 3, 2027", "2027-04-03", 'start: "2027-04-03"', "value", "The note also offers Saturday, April 10, 2027. The example had one date."),
          ex("date", "Saturday, April 10, 2027", "", "", "unused"),
          ex("guest_count", "maybe 18", "18", 'count: "18", approximate: "false"', "value", "The span is only maybe 18. The example count was a single exact number."),
          ex("guest_count", "maybe 25", "", "", "unused"),
          ex("budget", "We don't have a budget yet", "", "", "unused", "The example budget was a dollar amount, so this sentence was not used."),
          ex("catering_bar", "a simple cake and lemonade, no bar", "cake and lemonade; no bar", 'food: "cake and lemonade", bar: "none"'),
          ex("special_requests", "a dry place for the dog", "dry place for the dog", 'note: "dry place for the dog"')
        ],
        "3": [
          ex("contact_name", "Willa Perez", "Willa Perez", 'name: "Willa Perez"'),
          ex("event_type", "elopement", "elopement", 'value: "elopement"'),
          ex("date", "Saturday, April 3, 2027", "2027-04-03 or 2027-04-10", 'start: "2027-04-03", end: "2027-04-10"'),
          ex("date", "Saturday, April 10, 2027", "2027-04-03 or 2027-04-10", 'start: "2027-04-03", end: "2027-04-10"'),
          ex("guest_count", "maybe 18, maybe 25", "18–25, approximate", 'count: "18-25", approximate: "true"'),
          ex("budget", "We don't have a budget yet", "Not stated", 'stated: "false"'),
          ex("catering_bar", "a simple cake and lemonade, no bar", "cake and lemonade; no bar", 'food: "cake and lemonade", bar: "none"'),
          ex("special_requests", "a dry place for the dog", "dry place for the dog", 'note: "dry place for the dog"')
        ]
      }
    },
    {
      id: "priya",
      from: "Priya Nandakumar",
      subject: "Barn reception in September",
      tease: "States every field",
      focus: "special_requests",
      text: priya,
      lesson: "This note states every field in a shape close to the first example: one date, an exact count, a total venue budget, dinner and a bar, and one access request. With grounding off or on, the three-example row agrees, and nothing is invented. Zero examples copy the email's own words and skip the ramp. Here grounding is the highlight on each value, not a correction.",
      passes: {
        "0": [
          ex("contact_name", "Priya Nandakumar", "Priya Nandakumar", 'name: "Priya Nandakumar"'),
          ex("event_type", "wedding reception", "wedding reception", 'text: "wedding reception"'),
          ex("date", "Saturday, September 18, 2027", "Saturday, September 18, 2027", 'text: "Saturday, September 18, 2027"'),
          ex("guest_count", "90 guests", "90 guests", 'text: "90 guests"'),
          ex("budget", "$7,500", "$7,500", 'text: "$7,500"'),
          ex("catering_bar", "in-house dinner and a beer-and-wine bar", "in-house dinner and a beer-and-wine bar", 'text: "in-house dinner and a beer-and-wine bar"'),
          ex("special_requests", "a ramp at the garden entrance", "", "", "unused")
        ],
        "1": [
          ex("contact_name", "Priya Nandakumar", "Priya Nandakumar", 'name: "Priya Nandakumar"'),
          ex("event_type", "wedding reception", "wedding", 'value: "wedding"'),
          ex("date", "Saturday, September 18, 2027", "2027-09-18", 'start: "2027-09-18"'),
          ex("guest_count", "90 guests", "90", 'count: "90", approximate: "false"'),
          ex("budget", "$7,500", "$7,500 total", 'amount: "7500", unit: "total", currency: "USD"'),
          ex("catering_bar", "in-house dinner and a beer-and-wine bar", "in-house dinner; beer and wine", 'food: "in-house dinner", bar: "beer and wine"'),
          ex("special_requests", "a ramp at the garden entrance", "ramp at the garden entrance", 'note: "ramp at the garden entrance"')
        ],
        "3": [
          ex("contact_name", "Priya Nandakumar", "Priya Nandakumar", 'name: "Priya Nandakumar"'),
          ex("event_type", "wedding reception", "wedding", 'value: "wedding"'),
          ex("date", "Saturday, September 18, 2027", "2027-09-18", 'start: "2027-09-18"'),
          ex("guest_count", "90 guests", "90", 'count: "90", approximate: "false"'),
          ex("budget", "$7,500", "$7,500 total", 'amount: "7500", unit: "total", currency: "USD"'),
          ex("catering_bar", "in-house dinner and a beer-and-wine bar", "in-house dinner; beer and wine", 'food: "in-house dinner", bar: "beer and wine"'),
          ex("special_requests", "a ramp at the garden entrance", "ramp at the garden entrance", 'note: "ramp at the garden entrance"')
        ]
      }
    }
  ];

  var examples = [
    {
      n: 1,
      title: "Example 1",
      when: "Attached for 1 example and for 3.",
      text: "Amina Shah. Wedding on July 3, 2027. 80 guests. Venue budget $6,000. In-house dinner and a beer-and-wine bar. One guest needs a ramp.",
      teaches: "One date, attribute start 2027-07-03. Count 80, approximate false. Budget amount 6000, unit total. Food and bar as a pair. One special request."
    },
    {
      n: 2,
      title: "Example 2",
      when: "Added when the control is 3.",
      text: "Noah Pell. Friday, May 1, 2027 through Sunday, May 3, 2027. About 100 people. Budget $9,000 for the weekend.",
      teaches: "A range stores start and end. About 100 people sets approximate true."
    },
    {
      n: 3,
      title: "Example 3",
      when: "Added when the control is 3.",
      text: "Rae Quinn. We first said Saturday, June 2, 2027. Please switch us to Saturday, June 9, 2027. Budget is $70 a head. We don't have a caterer yet.",
      teaches: "The booking date is the later Saturday. A head sets unit per guest. A sentence that says not yet is extracted, not skipped."
    }
  ];

  function fieldById(id) {
    for (var i = 0; i < FIELDS.length; i++) {
      if (FIELDS[i].id === id) return FIELDS[i];
    }
    throw new Error("Unknown field " + id);
  }

  function passOf(email, exampleCount) {
    var pass = email.passes[String(exampleCount)];
    if (!pass) throw new Error("No pass " + exampleCount + " for " + email.id);
    return pass;
  }

  function locatedPass(email, exampleCount) {
    var pass = passOf(email, exampleCount);
    return pass.map(function (item) {
      var found = locate(email.text, item.extractionText, 0);
      if (found.occurrences !== 1) {
        throw new Error(email.id + " span is not unique: " + item.extractionText);
      }
      return {
        field: item.field,
        extractionText: item.extractionText,
        sheet: item.sheet,
        attributes: item.attributes,
        role: item.role,
        hint: item.hint,
        start_pos: found.start_pos,
        end_pos: found.end_pos
      };
    });
  }

  function assertNoOverlap(spans, label) {
    var sorted = spans.slice().sort(function (a, b) {
      return a.start_pos - b.start_pos || a.end_pos - b.end_pos;
    });
    for (var i = 1; i < sorted.length; i++) {
      if (sorted[i].start_pos < sorted[i - 1].end_pos) {
        throw new Error(
          "Overlap in " + label + ": " +
          JSON.stringify(sorted[i - 1].extractionText) + " / " +
          JSON.stringify(sorted[i].extractionText)
        );
      }
    }
  }

  function buildRows(email, exampleCount, groundingOn) {
    var located = locatedPass(email, exampleCount);
    var rows = FIELDS.map(function (field) {
      var mine = located.filter(function (item) { return item.field === field.id; });
      var values = mine.filter(function (item) { return item.role === "value"; });
      var first = values[0];
      var refused = "";
      var sheet;
      var tone = "value";
      if (email.reject && email.reject.field === field.id && !groundingOn) {
        sheet = email.reject.sheet;
        tone = "override";
      } else if (first) {
        sheet = first.sheet;
        tone = "value";
      } else if (email.reject && email.reject.field === field.id && groundingOn) {
        sheet = "Not filled";
        tone = "refused";
        refused = email.reject.sheet;
      } else {
        sheet = "Not extracted";
        tone = "missing";
      }
      if (groundingOn && email.reject && email.reject.field === field.id && first) {
        refused = email.reject.sheet;
      }
      var hinted = mine.filter(function (item) { return item.hint; })[0];
      return {
        id: field.id,
        label: field.label,
        extractionClass: field.id,
        sheet: sheet,
        attributes: first && tone !== "override" ? first.attributes : "",
        hint: hinted && groundingOn && tone !== "override" ? hinted.hint : "",
        marks: groundingOn ? mine : [],
        refused: groundingOn ? refused : "",
        tone: tone
      };
    });
    return rows;
  }

  function validate() {
    if (emails.length < 5 || emails.length > 6) {
      throw new Error("Expected 5 or 6 emails");
    }
    emails.forEach(function (email) {
      ["0", "1", "3"].forEach(function (count) {
        var located = locatedPass(email, count);
        assertNoOverlap(located, email.id + " pass " + count);
        located.forEach(function (item) {
          if (email.text.slice(item.start_pos, item.end_pos) !== item.extractionText) {
            throw new Error("Slice mismatch " + email.id);
          }
          fieldById(item.field);
        });
      });
      if (email.reject) {
        email.reject.absent.forEach(function (needle) {
          if (email.text.indexOf(needle) !== -1) {
            throw new Error(email.id + " contains " + needle);
          }
        });
      }
      buildRows(email, 0, true);
      buildRows(email, 3, false);
    });
    var samEmail = emails.filter(function (item) { return item.id === "sam"; })[0];
    if (samEmail.text.indexOf("$") !== -1 || samEmail.text.toLowerCase().indexOf("budget") !== -1) {
      throw new Error("Sam's note should not state a budget");
    }
  }

  validate();

  globalThis.GroundedExtractionLab = {
    fields: FIELDS,
    emails: emails,
    examples: examples,
    buildRows: buildRows,
    validate: validate,
    locate: locate
  };
})();
