public class Search {
  static int before(int[] a, int key) { int low=0, high=a.length-1; while (low<=high) { int mid=(low+high)/2; int v=a[mid]; if (v<key) low=mid+1; else if (v>key) high=mid-1; else return mid; } return -(low+1); }
  static void check(int[] a, int key) { for (int i=1;i<a.length;i++) if (a[i-1]>a[i]) return;
    int r=before(a,key); if (r>=0) { assert r<a.length && a[r]==key; } else { for (int i=0;i<a.length;i++) assert a[i]!=key; } }
  // every sorted array of up to 8 ints, every key
  static void upto8(int n,int p,int q,int r,int s,int t,int u,int v,int w,int key){ if(n<0||n>8)return; int[] a=new int[n]; if(n>0)a[0]=p; if(n>1)a[1]=q; if(n>2)a[2]=r; if(n>3)a[3]=s; if(n>4)a[4]=t; if(n>5)a[5]=u; if(n>6)a[6]=v; if(n>7)a[7]=w; check(a,key); }
  // the one line on its own: any low and high the loop could hold for an array of n
  static void line(int low,int high,int n){ if(!(0<=low&&low<=high&&high<n))return; int mid=(low+high)/2; assert low<=mid&&mid<=high; }
  static void fits(int low,int high){ line(low,high,1073741824); }
  static void one(int low,int high){ line(low,high,1073741825); }
  static void fixedAny(int low,int high){ if(!(0<=low&&low<=high&&high<Integer.MAX_VALUE))return; int mid=low+((high-low)/2); assert low<=mid&&mid<=high; }
  static void shiftAny(int low,int high){ if(!(0<=low&&low<=high&&high<Integer.MAX_VALUE))return; int mid=(low+high)>>>1; assert low<=mid&&mid<=high; }
  // old line against new line, no rules at all, for arrays of up to n items
  static void same(int low,int high,int n){ if(!(0<=low&&low<=high&&high<n))return; assert (low+high)/2 == low+((high-low)/2); }
  static void sameFits(int low,int high){ same(low,high,1073741824); }
  static void sameOne(int low,int high){ same(low,high,1073741825); }
  static void sameAny(int low,int high){ same(low,high,Integer.MAX_VALUE); }
}
