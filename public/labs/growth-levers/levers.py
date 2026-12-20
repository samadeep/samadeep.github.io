"""Which +10% is worth the most? A small model of a direct-to-consumer brand.

python3 levers.py            revenue and profit for a +10% on each lever
python3 levers.py --repeat   how much a +10% on repeat is worth, at different repeat rates
python3 levers.py --queue    how long a decision waits when one person makes all of them
python3 levers.py --cash     cash tied up at two growth levels, with and without supplier credit
"""
import sys
from fractions import Fraction as F

# Reported by the founder: 40% repeat, 57% gross margin (Shark Tank India), about Rs 700 a box (podcast).
# Assumed, to have something to multiply: visitors, conversion, cost of a visit.
BASE = dict(visitors=F(50_000), conversion=F(2, 100), basket=F(700), repeat=F(40, 100))
MARGIN, COST_PER_VISIT = F(57, 100), F(10)


def month(visitors, conversion, basket, repeat):
    """Steady month. Each order is followed by another with chance `repeat`: 1 + r + r^2 + ... = 1/(1-r)."""
    orders = visitors * conversion / (1 - repeat)
    revenue = orders * basket
    return revenue, revenue * MARGIN - visitors * COST_PER_VISIT


def pct(new, old):
    return f"{float(new / old - 1) * 100:+.1f}%"


def levers():
    r0, p0 = month(**BASE)
    print(f"base month: revenue Rs {float(r0):,.0f}   left after product cost and ads Rs {float(p0):,.0f}\n")
    print(f"{'+10% on':<12}{'revenue':>10}{'profit':>10}")
    for k in BASE:
        r, p = month(**{**BASE, k: BASE[k] * F(11, 10)})
        print(f"{k:<12}{pct(r, r0):>10}{pct(p, p0):>10}")
    r, p = month(**{k: v * F(11, 10) for k, v in BASE.items()})
    print(f"{'all four':<12}{pct(r, r0):>10}{pct(p, p0):>10}")


def repeat():
    print("repeat rate   orders per customer   revenue from a +10% on repeat")
    for r in (20, 30, 40, 50, 60, 70, 80):
        a, b = F(r, 100), F(r, 100) * F(11, 10)
        print(f"{r:>10}%{float(1 / (1 - a)):>22.2f}{pct(1 / (1 - b), 1 / (1 - a)):>25}")


def queue():
    print("one person, 20 minutes a decision, requests arriving at random")
    for busy in (50, 80, 90, 95):
        print(f"  {busy}% busy: answer comes back after {float(20 / (1 - F(busy, 100))):.0f} minutes on average")


def cash():
    print("cash tied up in product: 30 days of stock, customers pay in 2 days")
    for rev in (100, 300):                                   # lakh a month
        cost = rev * (1 - MARGIN)
        for credit in (0, 30):
            print(f"  Rs {rev // 100} crore a month, {credit:>2} days of supplier credit: Rs {float(cost * (30 + 2 - credit) / 30):.1f} lakh")
    print(f"paying 2% more for 30 extra days = {float(F(2, 100) * F(365, 30)) * 100:.1f}% a year")


if __name__ == "__main__":
    {"--repeat": repeat, "--queue": queue, "--cash": cash}.get((sys.argv[1:] or [""])[0], levers)()
