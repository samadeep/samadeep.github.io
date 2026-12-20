---
title: 'Should a Growing Startup Go Wide or Go Deep?'
description: 'When to launch more products, hire more people or spend more on growth: a startup growth formula worked through with numbers from a real oats brand.'
standfirst: 'An oats founder asked about more products, more people and bigger plans. Work it through and the same 10% improvement is worth 10% more profit in one place and 40% in another.'
hook:
  stat: '+10% → +40%'
  caption: 'the same 10% lift, worth four times the profit when it lands on conversion instead of ads'
date: '2026-12-20'
topic: business
tags: [startups, unit-economics, growth, cash-flow, hiring]
---

Yash Kalra sells oats you can drink, from a small factory that began in his hometown of Kota. His brand, GOAT Life, launched in 2023 and made ₹11 lakh (₹1.1 million) by the following March[^ceo]. By February 2026 it was making about ₹1 crore (₹10 million) *a month*[^tbi].

That month a podcast came out with him sitting across from Shantanu Deshpande, who founded Bombay Shaving Company, and Aditya Sehgal, a former president of Reckitt[^ep]. He brought three questions. Should I add more products? Should I hire more people? How do I plan when growth comes in spikes?

Underneath, they're one question: **more of what?**

Sehgal went to the whiteboard and wrote a formula:

```text
sales = visitors × conversion
        × basket size × repeat
```

Four numbers, multiplied. Improve each by 10% and the gains compound. But the board leaves a puzzle open. If you could improve only *one* of them by 10%, which would you pick?

Make your guess, then try it. Press one **+**, read the last line, reset, press another.

<div data-lab="growth"></div>

## Equal on sales, unequal on profit

The formula says it doesn't matter. Multiply any one term by 1.1 and sales rise 10%. Now look at what's left after paying for the product and the ads:

```chart title="The same +10% is worth four times more on conversion than on traffic" sub="change in monthly profit after product cost and ads" note="Repeat and margin are the founder's reported figures; visitors, conversion and ad cost are assumed" alt="Bar chart of the change in monthly profit from a 10 percent improvement in each lever. More visitors: 10 percent. Higher repeat: 28.8 percent. Better conversion: 40.3 percent. Bigger basket: 40.3 percent."
bar
unit %
accent "Better conversion"
"More visitors" 10
"Higher repeat" 28.8
"Better conversion" 40.3
"Bigger basket" 40.3
```

Why the gap? Ten percent more visitors means roughly ten percent more ad spend, so profit only keeps pace. Ten percent better conversion brings the same extra buyers for **no extra ad spend**, and their whole margin drops through.

The exact 40% depends on an ad cost I assumed. The order doesn't: if you pay for each visit, better conversion always beats more visits, and the thinner your profit, the wider the gap.

> **Insight:** Traffic is the one lever you have to buy again every month. Fix what happens after people arrive before you pay for more arrivals.

## Repeat is a loop, not a multiplier

The obvious next thought is that repeat must be the best lever of all. It wasn't, and the reason is worth a minute.

The whiteboard treats repeat as one more number to multiply by. But a customer who comes back can come back *again*. If 40% of orders lead to another, 100 first orders bring 40 second ones, then 16, then 6. That adds up to 1/(1 − 0.4), or **1.67 orders per customer**.

```chart title="Repeat pays slowly, then suddenly: most of the climb comes after 80%" sub="average orders per customer, by the chance that each order leads to another" alt="Line chart of orders per customer against repeat rate. 20 percent: 1.25 orders. 30 percent: 1.43. 40 percent: 1.67, highlighted. 50 percent: 2. 60 percent: 2.5. 70 percent: 3.33. 80 percent: 5. 90 percent: 10."
line
unit orders
accent "40%"
"20%" 1.25
"30%" 1.43
"40%" 1.67
"50%" 2
"60%" 2.5
"70%" 3.33
"80%" 5
"90%" 10
```

Kalra has reported a 40% repeat rate[^ceo], which sits on the flat part of that curve. There, a 10% better repeat rate lifts sales by only 7.1%. The break-even is exactly 50%: below it, repeat is the *weakest* sales lever; above it, the strongest. At 70%, the same nudge is worth 30%.

Going from good to great at repeat is a different business, not a better month. Oats Overnight, the American brand Kalra brought up, shows the far end: 94% of its online revenue comes from subscriptions[^nc], and it reportedly passed $200 million in 2025[^fb].

That's why Sehgal's homework was to track cohorts. Take everyone who first bought in one month, and count how many still order two, three, twelve months later. If the line flattens, you have a habit. If it slides to zero, you have a launch.

## So, more products?

Kalra wanted to widen into breakfast. Deshpande asked him the best question of the hour: "Are you a breakfast company or are you an oats company?"[^ep]

It sounds like branding. It's really about what the next step lets you **reuse**.

```fig title="A new occasion reuses the factory; a new product starts another one" alt="Two panels. Left, own the breakfast: one occasion, breakfast, points to three different products, oats, a savoury mix and a bar, each needing its own recipe, suppliers and line. Right, own the oats: one product, oats, highlighted, points to three occasions, morning, after the gym and after school, all from one recipe, one set of suppliers and one line."
panel Own the breakfast
row
b: main "breakfast" span 3
row
o1: box "oats\nline 1"
o2: box "mix\nline 2"
o3: box "bar\nline 3"
b -> o1
b -> o2
b -> o3
panel Own the oats
row
o: main "oats, one line" span 3 accent
row
t1: box "morning\n8 am"
t2: box "gym\n7 pm"
t3: box "school\n4 pm"
o -> t1
o -> t2
o -> t3
```

A new product for the same meal needs a new recipe, suppliers and stock. The same oats sold for a new moment need a new message. Both look like "going wide", and only one multiplies your work.

Their example was iD Fresh Food, which sells dosa batter and never set out to own breakfast. Its numbers back them up, with a wrinkle. It sold only batter for its first few years[^idstory], but by the year to March 2023, batter was 40% of revenue and parotas about 35%[^id23]. So the second product did matter. It came *after* the first one was strong.

Flavours are the clever middle. Oats Overnight has about 60[^nc]: endless variety for the customer, nearly the same job for the factory.

## More people, then?

By then Kalra had a team of about two dozen, and every decision still came to him. The instinct is to hire. But look at what hiring does if decisions don't move.

Say a decision takes you 20 minutes, and requests land at random. If they fill half your day, people wait about 40 minutes for an answer. At 80% it's 100 minutes. At 95% it's **400**.

That's the same 1/(1 − x) curve as repeat customers, now working against you. New people who can't decide anything only send you more questions, and push you up the steep end.

> **Insight:** A hire adds capacity only if some decisions leave your desk with them. Otherwise you've hired a longer queue.

The fix from the whiteboard was plain. Split the company into three: product, brand and sales. Write down what each person's job is, what number says it's going well, and how often you'll check. Keep the few things only a founder can do, and hire slightly fewer people than feels comfortable.

## Plan big, pay small

The last question was about spiky growth, and the advice came as a pair: be ambitious about the long-term vision, and conservative about next month's cash.

Here's why those don't contradict. Suppose you hold 30 days of stock and customers pay you within two days. How much money is stuck in oats?

```chart title="30 days of supplier credit turns a ₹138 lakh problem into a ₹9 lakh one" sub="cash tied up in stock, by monthly sales and days of supplier credit" note="57% gross margin as reported; 30 days of stock is assumed" alt="Bar chart of cash tied up in stock. At 1 crore rupees a month with no supplier credit: 45.9 lakh. At 1 crore with 30 days of credit: 2.9 lakh. At 3 crore with no credit: 137.6 lakh. At 3 crore with 30 days of credit: 8.6 lakh, highlighted."
bar
unit lakh
accent "₹3 cr, 30 days"
"₹1 cr, no credit" 45.9
"₹1 cr, 30 days" 2.9
"₹3 cr, no credit" 137.6
"₹3 cr, 30 days" 8.6
```

Tripling sales without credit swallows another ₹92 lakh *before* you see the benefit. A profitable company can die of that. With credit, your suppliers fund the growth.

So Sehgal's rule was to give a little on price, but never on payment days. It's good advice with a price tag: paying 2% more for 30 extra days works out to about **24% a year**. That's a costly loan. Take it when the alternative is running dry, and drop it when you can borrow for less.

## Where the advice runs out

"Go deep" can be overdone. A study of 187 shampoo and detergent brands in China found that bigger brands get more buyers *and* more repeat purchases from each[^dj]. Small brands lose on both. Loyalty tends to follow reach, so you can't polish a tiny customer base forever.

That fits the curve above. Depth comes first because it makes reach affordable, not because it replaces it.

## Back to the whiteboard

Three questions went in: more products, more people, bigger plans. The answers all had the same shape. Don't add yet. Find the thing you already do that gets better each time it's repeated (an order, a recipe, a decision someone else can make, a payment cycle) and repeat that.

Then go wide, from the strongest place you have.

Try it on something you run or work in. Which of the four numbers are you improving this month, and is it the one you have to buy again next month?

<details>
<summary>The model, and what it can't tell you</summary>

Every number above comes from one short script. Change the inputs to your own:

```zsh
curl -O https://samadeep.github.io/labs/growth-levers/levers.py
python3 levers.py            # +10% on each lever
python3 levers.py --repeat   # why 50% is the turning point
python3 levers.py --queue    # the founder as a bottleneck
python3 levers.py --cash     # supplier credit
```

- **Reported, not audited:** the 40% repeat rate and 57% gross margin are what the founder told Shark Tank India, as covered by the press. ₹700 a box is roughly what he quotes on the podcast.
- **Assumed:** 50,000 visitors, 2% conversion, ₹10 per visit and 30 days of stock. They aren't GOAT Life's figures. A basket only grows profit this well if you don't discount to get it.
- **Simplified:** the model gives every order the same chance of leading to another. Real customers who have ordered three times are likelier to order a fourth, and "40% repeat" can be measured several ways. That's the case for cohorts.
- **The queue** assumes random arrivals and one person answering in turn (an M/M/1 queue). A simulation of 20 million decisions gave the same waits to within a minute.
- **Who said what:** the episode was read from an auto-generated transcript without speaker names, with parts of the Hindi missing. Points are paraphrased and credited by context.
- This is an explanation of ideas, not financial advice.

</details>

[^ceo]: [Goat Life Secures ₹2 Cr Investment on Shark Tank India](https://www.ceovine.com/goat-life-secures-2-cr-investment-on-shark-tank-india), CEO Vine, 2026.
[^tbi]: Nishtha Kawrani, [How a Quick Breakfast Idea Made It to Shark Tank](https://thebetterindia.com/startup/shark-tank-breakfast-startup-goat-life-yash-kalra-mumbai-india-11093869), The Better India, February 2026.
[^ep]: [Shark Tank's GOAT Life Gets a Reality Check on Its ₹1 Cr to ₹10 Cr Scale-Up Strategy](https://podcasts.apple.com/us/podcast/shark-tanks-goat-life-gets-a-reality-check-on-its/id1657402141?i=1000750515485), The BarberShop with Shantanu, season 5, episode 2, 19 February 2026.
[^nc]: [How to build a better subscription business](https://newconsumer.com/2025/06/brian-tate-oats-overnight-interview-subcription-dtc/), interview with Brian Tate, The New Consumer, June 2025.
[^fb]: Siân Yates, [Astō backs Oats Overnight with $45m](https://www.foodbev.com/news/ast%C5%8D-backs-oats-overnight-with-45m-as-breakfast-brands-chase-repeat-consumption), FoodBev, 30 January 2026. The revenue figure is attributed to unnamed people familiar with the matter.
[^idstory]: [Decoding iD Fresh Food's INR 1,100 Cr High-Stakes Growth Story](https://inc42.com/startups/from-batter-to-billion-decoding-id-fresh-foods-inr-1100-cr-high-stakes-growth-story/), Inc42.
[^id23]: [iD Fresh Food Earned INR 479 Cr By Selling Idli & Dosa Batter In FY23](https://inc42.com/buzz/id-fresh-food-earned-inr-479-cr-by-selling-idli-dosa-batter-in-fy23), Inc42. Batter ₹191.5 crore and parotas ₹167 crore, of ₹479.2 crore.
[^dj]: Zhilin Yang, Zili Bi and Nan Zhou, [The Double Jeopardy Phenomenon and the Mediating Effect of Brand Penetration between Advertising and Brand Loyalty](https://www.cambridge.org/core/journals/journal-of-advertising-research/article/double-jeopardy-phenomenon-and-the-mediating-effect-of-brand-penetration-between-advertising-and-brand-loyalty/0FE057A183B2E95649551A345E048A82), Journal of Advertising Research, 2005.
