public final class Search {
  /*@ public normal_behavior
    @ requires a != null;
    @ requires (\forall int x, y; 0 <= x && x < y && y < a.length; a[x] <= a[y]);
    @ ensures \result >= 0 ==> \result < a.length && a[\result] == key;
    @ ensures \result < 0 ==> (\forall int x; 0 <= x && x < a.length; a[x] != key);
    @ assignable \strictly_nothing;
    @*/
  public static int binarySearch(int[] a, int key) {
    return -1;
  }
}
