def binary_search(a, key):
    low, high = 0, len(a) - 1
    while low <= high:
        mid = (low + high) // 2
        if a[mid] < key: low = mid + 1
        elif a[mid] > key: high = mid - 1
        else: return mid
    return -(low + 1)
for n in (1_000, 2**30 + 1, 2**40):
    print(f"{n:,} items: found the last one at {binary_search(range(n), n - 1):,}")
