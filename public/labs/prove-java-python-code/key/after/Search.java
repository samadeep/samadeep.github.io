public final class Search {
  /*@ public normal_behavior
    @ requires a != null;
    @ requires (\forall int x, y; 0 <= x && x < y && y < a.length; a[x] <= a[y]);
    @ ensures \result >= 0 ==> \result < a.length && a[\result] == key;
    @ ensures \result < 0 ==> (\forall int x; 0 <= x && x < a.length; a[x] != key);
    @ assignable \strictly_nothing;
    @*/
  public static int binarySearch(int[] a, int key) {
    int low = 0;
    int high = a.length - 1;
    /*@ loop_invariant 0 <= low && low <= a.length && -1 <= high && high < a.length;
      @ loop_invariant low <= high + 1;
      @ loop_invariant (\forall int x; 0 <= x && x < low; a[x] < key);
      @ loop_invariant (\forall int x; high < x && x < a.length; a[x] > key);
      @ assignable \strictly_nothing;
      @ decreases high - low + 1;
      @*/
    while (low <= high) {
      int mid = low + ((high - low) / 2);
      int midVal = a[mid];
      if (midVal < key) low = mid + 1;
      else if (midVal > key) high = mid - 1;
      else return mid;
    }
    return -(low + 1);
  }
}
