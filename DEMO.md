# A 90-second RailBuddy walkthrough

**Opening**  
“A late train is only half the problem. Can I still make the transfer, and when should my phone interrupt me?”

**First 15 seconds**  
Choose **Try passenger demo**. Use 11072 connecting to 12004. Show the booked train, estimated walk and read-only platforms. Point out that the 11:05 backup arrives at 1 PM, 55 minutes earlier than the 10:40 alternative.

**Optional stop comparison**  
Choose Mathura Jn (MTJ) with 11072 and 12004. RailBuddy shows arrival at 11:50 AM and a ₹310 fare for this leg even though 12004 continues to Gwalior. Open **Compare trains**. The sample 22436 skips Mathura, so it drops out. Select **Check connection** to see the Gomti Express backup, which stops at Mathura at 12:39 PM. The replay returns to the Agra sample.

**Next 28 seconds**  
Select **Run 28s delay demo**. Keep the three result cards visible. The scenario replaces the current sample journey and enables in-app alerts.

| Time | What changes | What to explain |
| --- | --- | --- |
| 0 s | Fresh update | Keep the booked train. |
| 7 s | Report ages to 42 minutes | The arrival window widens. The quiet caution becomes a warning. |
| 14 s | Delay confirmed | The booked transfer is now unlikely. The backup gets visual priority. |
| 21 s | 22436 cancelled | A different backup appears even though the original connection still has the same risk. |
| 28 s | Second train delayed and platform reassigned | The connection is feasible again. The walk updates automatically. |

**Next 25 seconds**  
Open **Alert history** and **Why this alert?**. Under **Test different conditions**, move the last update to 60 minutes ago. Show that a stale report cannot produce a green Safe verdict. Change walking needs to Step-free and check again.

**Final 20 seconds**  
Open **Compare alert rules**. Describe the trade-off on the synthetic benchmark. The new rule catches more simulated misses and produces more false alerts than the old rule. Mention that only local Node mode can continue monitoring after the page closes.

**If asked about the other features**  
Replay and open Offline Videos to demonstrate an alert in the player. For an operations example, select 12002 and show its shared incident in Admin Ops. The luggage and essentials flows help during a longer wait.

**Before presenting**  
Install dependencies ahead of time. Rehearse on the same laptop and browser. Test notifications with consent or use the inbox. Keep the portable HTML as a fallback. Use Reset before starting and turn off alerts when finished.
