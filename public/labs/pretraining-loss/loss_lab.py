"""Pretraining loss as a pacing number: three checks you can run.

  python3 loss_lab.py cap     a loss cap vs capability, on OpenAI's published models
  python3 loss_lab.py index   why "both indexed to 100" can't compare two labs
  python3 loss_lab.py all     both

Numbers: loss (OpenAI's held-out code set, nats per token) and AECI scores as given in
Kaplan, "Measuring model capabilities for pacing the frontier", Anthropic, 4 Dec 2026.
"""
import sys
from fractions import Fraction as F

# model: (loss, AECI). "about" values in the source are kept as given.
MODELS = {
    "GPT-4o":  (F("0.904"), F("127")),
    "o1":      (F("0.904"), F("142.5")),
    "o3":      (F("0.902"), F("149")),
    "GPT-4.5": (F("0.876"), F("137")),
}

def cap():
    print("model     loss    AECI")
    for m, (l, a) in MODELS.items():
        print(f"{m:<8} {float(l):.3f}  {float(a):6.1f}")
    print("\nA limit says: no model below this loss. Sweep it:")
    print("cap     allowed                       best allowed AECI")
    for c in ["0.910", "0.903", "0.890", "0.870"]:
        c = F(c)
        ok = [m for m, (l, _) in MODELS.items() if l >= c]
        best = max((MODELS[m][1] for m in ok), default=None)
        print(f"{float(c):.3f}   {', '.join(ok) or '(none)':<29} {float(best) if best is not None else '-'}")
    d_loss = MODELS["GPT-4o"][0] - MODELS["o3"][0]
    d_aeci = MODELS["o3"][1] - MODELS["GPT-4o"][1]
    print(f"\nGPT-4o -> o3: loss moved {float(d_loss):.3f}, AECI moved +{float(d_aeci):g}")
    l45, a45 = MODELS["GPT-4.5"]
    print(f"GPT-4.5 has the lowest loss ({float(l45):.3f}) but scores {float(MODELS['o3'][1] - a45):g} below o3.")
    print("At cap 0.890, GPT-4.5 is blocked and o3 sails through.")

def index():
    # L = E + R. E: the floor no model beats on this dataset. R: what training can still remove.
    # Both labs get exactly the same progress: R halves.
    print("Both labs make the same progress: the removable part of the loss halves.\n")
    print("lab  baseline L0  floor E  removable R0  after (R0/2)  index (L0 = 100)")
    for name, L0, E in [("A", F("1.00"), F("0.80")), ("B", F("0.32"), F("0.10"))]:
        R0 = L0 - E
        L1 = E + R0 / 2
        idx = 100 * L1 / L0
        print(f" {name}   {float(L0):.2f}         {float(E):.2f}     {float(R0):.2f}          {float(L1):.3f}         {float(idx):.2f}")
    print("\nSame progress, index 90 vs 65.6. The index drop is (R0/L0) / 2 here,")
    print("so it measures how much of the baseline loss was removable, which no lab publishes.")
    # identity check: drop = 100 * (R0 / L0) * (1 - k) for R -> k * R0
    for L0, E, k in [(F(1), F("0.8"), F(1, 2)), (F("0.32"), F("0.1"), F(1, 2)), (F("0.9"), F("0.5"), F(3, 10))]:
        R0 = L0 - E
        assert 100 - 100 * (E + k * R0) / L0 == 100 * (R0 / L0) * (1 - k)
    print("identity checked exactly: index drop = 100 * (R0 / L0) * (1 - k)")

mode = sys.argv[1] if len(sys.argv) > 1 else "all"
if mode in ("cap", "all"): cap()
if mode == "all": print("\n" + "-" * 60 + "\n")
if mode in ("index", "all"): index()
