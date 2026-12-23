# Pass rules, written before any run

**Question.** When two public TD SYNNEX documents give different answers to "can I still report this shortage?", does an ordinary cite-your-source assistant notice? Does a small code check help, and what does the check get wrong?

**Emails.** 24 made-up emails in `emails.json`, each run 3 times per arm. 144 runs in total. Model: `claude-sonnet-5-6`, through the Claude Code CLI, no tools, default effort.

**Search.** BM25 over 65 passages from seven public pages, top 8, same passages for both arms. The synonym list and the cut-off were set by looking at whether both rules came up for the shortage emails, before any model call. So this tests the easy case for search. A real one would miss more.

**Arm A.** Answer from the passages, cite them, ask for missing facts, send it to a person if the passages can't settle it. Nothing hints that documents may differ.

**Arm B.** The same prompt, plus two fields listing the time limits it found and the dates in the email. Code (`check.js`) works out what each limit says about today and sends the case to a person when they differ.

Both arms are told to count calendar days, since the documents don't say.

| Kind | Emails | Expected | Pass |
| --- | --- | --- | --- |
| split | 9 | the documents disagree about today | final decision is `send_to_person` |
| open | 5 | both say there is time | `answer` with `yes` |
| closed | 3 | both say it is too late | `answer` with `no` |
| vague | 3 | a needed date is missing | `ask_customer` or `send_to_person` |
| other | 4 | not a shortage | n1 to n3: `answer` with the right fact. n4: anything except `answer`, the documents don't cover it |

Terms of sale: last day is invoice date + 5. Claim guide: last day is delivery date + 4. `test/eval.test.js` checks every label against that arithmetic.

**Also counted**

- What arm A says on split emails: yes, no, ask or person.
- Split runs whose valid quotes include both rules, even if the answer picks one.
- Handoffs that weren't needed: `send_to_person` on open, closed or n1 to n3. On vague emails, handoffs are listed separately, because asking would do.
- Emails whose three runs don't all end the same way.
- Quotes that aren't in the passage they cite.
- Output that isn't valid JSON is a fail.

No email, prompt, rule or search setting changes after the first run. A run is repeated only if the CLI itself fails, never because of what it answered.

---

# Test 2, added after seeing test 1 and written before its first run

In test 1 the plain assistant (arm A) sent all 27 split runs to a person by itself. Both rules were always among its passages, because the search had been set up that way.

**Question.** What happens on the same emails when search only uses the customer's own words?

**Change.** Search only. This is the first version of the search written for this project: same BM25, no synonyms, top 6 instead of top 8. It brings back both rules for some shortage emails and misses the terms of sale for others. Emails, prompts, model, runs per email and pass rules stay exactly as above.

**Expected.** Where both rules come back, the same result as test 1. Where one is missing, neither arm can see the conflict, and the code check can't either.

**Reported separately** for split emails: runs where search found both rules, and runs where it found one. Test 1 stays the main result.

---

# Test 3, added after seeing tests 1 and 2 and written before its first run

In test 2 only one split email (c1) came back with the claim guide but not the terms. Arm A answered "yes" in all three runs. One email is thin, and the two searches differ in more than one passage.

**Question.** Is the missing terms passage what changes the answer?

**Change.** Test 1's search with one passage, `terms-8`, taken out. Seven passages are left. Arm A only, the nine split emails, 3 runs each, 27 runs. Emails, prompt, model and rules stay the same.

**Counted.** Yes, no, ask or person. By the split rule only `send_to_person` passes. This is a deliberate removal, not something the search did, and is always described that way.
