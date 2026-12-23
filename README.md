# Five Days

An independent test by Abdallah Safi, made for TD SYNNEX. Not affiliated with TD SYNNEX, and not a system they use.

A box arrives with units missing. Two public TD SYNNEX pages give a customer five days to report it, counted from different dates. I gave an AI assistant made-up customer emails and changed which pages it could see.

**Result.** On nine made-up emails where the two pages give different answers, the assistant sent all nine to a person when it had both pages. When I took the terms passage out on purpose, it told all nine yes. Each email was run three times, with the same outcome every time.

The code check I built to catch the conflict added nothing. The assistant had already noticed.

## Run it

```
npm run dev     # http://127.0.0.1:5200, needs Python 3
npm test        # dates, scorer and page data, needs Node 22+
```

No build step and no dependencies.

## How the test ran

- **Documents.** Seven public pages, read on December 23, 2026 and split into 65 passages (`eval/passages.json`): the terms of sale, the freight damage and shortage guide, three other customer care pages, the PartnerFirst instructions and the warehouse list. The text belongs to TD SYNNEX.
- **Search.** Word matching (BM25) in `eval/retrieve.js`.
- **Emails.** 24 made-up emails in `eval/emails.json`: 9 where the pages disagree about that day, 5 where both leave time, 3 where both have closed, 3 with a missing date, 4 that aren't shortages.
- **Arm A.** Answer from the passages, quote them, ask for missing facts, send it to a person if the passages can't settle it. No hint that pages may disagree.
- **Arm B.** The same, plus a list of the time limits it found. Code works out each deadline and sends the case to a person when they differ about that day (`eval/check.js`).
- **Model.** Claude Sonnet 5.6 (`claude-sonnet-5-6`) through the Claude Code CLI, no tools, default settings, 3 runs each.
- **Order.** Emails, prompts and pass rules were committed before the first run (`eval/RULES.md`). Tests 2 and 3 were added after seeing earlier results, and each was written down before it ran. All 315 answers are in `eval/runs*`, with the model's words unedited.

## Results

Runs that ended the right way. "Conflicts" are the nine emails where the pages disagree, three runs each, so 27 runs and not 27 cases.

| Test | Conflicts, A | Conflicts, B | All 72, A | All 72, B |
| --- | --- | --- | --- | --- |
| 1. Search tuned to find both pages | 27 | 27 | 72 | 69 |
| 2. Customer's words only | 24 | 24 | 65 | 63 |
| 3. Test 1 with the terms passage removed | 0 | not run | not run | not run |

- **Test 1.** The check did harm once: on x2 the model left the delivery date blank, so the code asked for it. The model's own "too late" was right, all 3 runs.
- **Test 2.** Search missed the terms for one conflicting email, c1, and the assistant said yes in all 3 runs. For two others it found neither deadline and the assistant asked a person. It also said yes in 3 runs to an email with no invoice date, and in 6 runs gave the later deadline to a customer who still had time. The check missed the same cases, because it can't compare a page search didn't find. In one run A asked an extra question.
- **Unneeded handoffs.** None to a person on emails the pages could answer, in either arm. One email with a missing date went to a person when a question would have done, in every run of both arms.
- **Quotes.** Every quote in tests 1 and 2 was word for word from its passage.

**One scoring correction.** My pattern for one email accepted "30 days" but not "30 calendar days", the same right answer. The table counts those as right. By the original rule the last two columns are 70 and 66 for test 1, and 62 and 60 for test 2. The conflict results don't change. `eval/results.json` has both.

## Limits

- Made-up emails, written by the same person who built the test. One model, one prompt, one day.
- Three runs of the same email are not three separate cases. The conflict result is nine emails.
- The synonyms in test 1 were chosen so both pages came up on these emails. Real search would miss more.
- Test 3 removes a passage on purpose. It shows what a miss does, not how often one happens.
- The guide's five days are written for small parcel or LTL shipments. Most of the emails don't say how the box was shipped.
- Both arms were told to count calendar days. Neither page defines "days".
- TD SYNNEX may have an internal rule that settles which date applies. The page doesn't say which document governs a claim.

## Run the test again

```
node eval/run.js            # test 1
node eval/run.js plain      # test 2
node eval/run.js removed    # test 3
node eval/score.js          # writes eval/results.json
node eval/page-data.js      # writes src/recorded.json
```

Needs the Claude Code CLI signed in. Finished runs are skipped, so delete a `runs` folder to repeat it.

## What is real on the page

- **Real.** The recorded answers, both quoted rules, the "acceptance in full" and "signed by both parties" sentences ([terms of sale](https://www.tdsynnex.com/ca/en/terms-and-conditions.html), [claim guide](https://www.tdsynnex.com/na/ca/td-synnex-customer-care/freight-damage-short-guidelines/#el-2f0962ba)), the two claim codes behind the plain-words slip ([request template](https://www.tdsynnex.com/na/ca/td-synnex-customer-care/wp-content/uploads/sites/146/2025/07/Customer-Batch-Request-Create-Template.xlsx)), the [Mississauga warehouse address](https://www.tdsynnex.com/na/ca/sales-warehouses/), and all date arithmetic.
- **Made up.** Customers, orders, prices and trip lengths.
- **Assumed.** The sample invoice is dated the day the box ships. TD SYNNEX's [FY2025 10-K](https://www.sec.gov/Archives/edgar/data/1177394/000162828026003598/snx-20251130.htm) says "We generally invoice a customer upon shipment, or in accordance with specific contractual provisions."

No model runs in the page. Archivo is used under the SIL Open Font License (`fonts/LICENSE`).
