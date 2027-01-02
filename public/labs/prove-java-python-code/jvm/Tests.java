import java.util.*;
public class Tests {
  static int before(int[] a, int key) { int low=0, high=a.length-1; while (low<=high) { int mid=(low+high)/2; int v=a[mid]; if (v<key) low=mid+1; else if (v>key) high=mid-1; else return mid; } return -(low+1); }
  // random sorted arrays, checked against a plain left to right scan
  public static void main(String[] z) { long seed=Long.parseLong(z[0]); int n=Integer.parseInt(z[1]); Random r=new Random(seed); long t=System.nanoTime(); int bad=0;
    for (int i=0;i<n;i++) { int[] a=new int[r.nextInt(1001)]; for (int j=0;j<a.length;j++) a[j]=r.nextInt(2000)-1000; Arrays.sort(a); int key=r.nextInt(2000)-1000;
      int got=before(a,key); boolean there=false; for (int v:a) if (v==key) there=true; if (there ? !(got>=0 && a[got]==key) : got>=0) bad++; }
    System.out.printf("seed=%d arrays=%d wrong=%d seconds=%.1f%n",seed,n,bad,(System.nanoTime()-t)/1e9); } }
