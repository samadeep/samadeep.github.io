public class Crash {
  static int before(byte[] a, int key) { int low=0, high=a.length-1; while (low<=high) { int mid=(low+high)/2; int v=a[mid]; if (v<key) low=mid+1; else if (v>key) high=mid-1; else return mid; } return -(low+1); }
  static int after(byte[] a, int key) { int low=0, high=a.length-1; while (low<=high) { int mid=low+((high-low)/2); int v=a[mid]; if (v<key) low=mid+1; else if (v>key) high=mid-1; else return mid; } return -(low+1); }
  // zeros then a single 1 in the last slot: sorted, and the search must walk right
  public static void main(String[] z) { for (String s : z) { int n=Integer.parseInt(s); byte[] a=new byte[n]; a[n-1]=1;
      String o; try { o=""+before(a,1); } catch (Throwable t) { o=t.toString(); }
      System.out.println("n="+n+" before="+o+" after="+after(a,1)); a=null; } } }
