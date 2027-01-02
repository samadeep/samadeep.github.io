import com.zaxxer.hikari.*;
import java.nio.file.*;
import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

/** One harness for every experiment in the post. Usage: java PoolLab key=value ...
 *  mode=closed  N app threads, exponential think time (mean thinkMs), each: borrow -> work -> return. Sweeps pool sizes.
 *  mode=open    requests arrive at a fixed rate (Poisson), whether or not earlier ones finished.
 *  mode=burst   N requests arrive at the same instant.
 *  Every request records: wait (asking the pool until it has a connection), db (holding the connection), total. */
public class PoolLab {
  static Map<String, String> A = new HashMap<>();
  static String s(String k, String d) { return A.getOrDefault(k, d); }
  static int i(String k, int d) { return Integer.parseInt(s(k, "" + d)); }
  static final int ROWS = 1_000_000;
  static int cpuRows, holdMs, longPct, longRows, bigRows, bigReads;
  static boolean releaseFirst;

  static HikariDataSource pool(int size) {
    HikariConfig c = new HikariConfig();
    c.setJdbcUrl(s("url", "jdbc:postgresql://127.0.0.1:5416/postgres"));
    c.setUsername("postgres"); c.setPassword("x");
    c.setMaximumPoolSize(size);
    c.setConnectionTimeout(i("connectionTimeout", 30000));
    c.setInitializationFailTimeout(20000);
    HikariDataSource ds = new HikariDataSource(c);
    long end = System.nanoTime() + 30_000_000_000L;           // wait until the fixed-size pool is full
    while (ds.getHikariPoolMXBean().getTotalConnections() < size && System.nanoTime() < end) sleep(5);
    return ds;
  }
  /** The user's side of the loop: exponential think time, mean thinkMs. 0 = hammer. */
  static void think() { int z = i("thinkMs", 20); if (z > 0) try { long ns = (long) (-Math.log(1 - ThreadLocalRandom.current().nextDouble()) * z * 1e6); Thread.sleep(ns / 1_000_000, (int) (ns % 1_000_000)); } catch (InterruptedException e) { throw new RuntimeException(e); } }
  static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new RuntimeException(e); } }

  static void q(Connection c, String sql, int... p) throws SQLException {
    try (PreparedStatement st = c.prepareStatement(sql)) {
      for (int k = 0; k < p.length; k++) st.setInt(k + 1, p[k]);
      if (st.execute()) try (ResultSet r = st.getResultSet()) { while (r.next()) r.getObject(1); }
    }
  }
  static void sum(Connection c, int rows) throws SQLException {
    int a = ThreadLocalRandom.current().nextInt(1, ROWS - rows);
    q(c, "select sum(abalance) from accounts where aid between ? and ?", a, a + rows - 1);
  }
  /** rec = {start, acquired, released, kind}; returns when the request is done. */
  static void work(HikariDataSource ds, String w, long[] rec) throws SQLException {
    var rnd = ThreadLocalRandom.current();
    Connection c = ds.getConnection(); rec[1] = System.nanoTime();
    try {
      switch (w) {
        case "cpu" -> sum(c, cpuRows);
        case "mixed" -> { boolean big = rnd.nextInt(100) < longPct; rec[3] = big ? 1 : 0; sum(c, big ? longRows : cpuRows); }
        case "point" -> q(c, "select abalance from accounts where aid = ?", rnd.nextInt(1, ROWS));
        case "txn" -> { c.setAutoCommit(false); int a = rnd.nextInt(1, ROWS);
          q(c, "update accounts set abalance = abalance + ? where aid = ?", 1, a);
          q(c, "select abalance from accounts where aid = ?", a);
          q(c, "insert into history(aid, delta, mtime) values (?, ?, now())", a, 1);
          c.commit(); c.setAutoCommit(true); }
        case "disk" -> { StringBuilder b = new StringBuilder("select sum(length(pad)) from big where id in (");
          for (int k = 0; k < bigReads; k++) b.append(k == 0 ? "?" : ",?"); b.append(')');
          int[] ids = new int[bigReads]; for (int k = 0; k < bigReads; k++) ids[k] = rnd.nextInt(1, bigRows);
          q(c, b.toString(), ids); }
        case "hold" -> { int a = rnd.nextInt(1, ROWS);       // read, call another service, write
          if (releaseFirst) { q(c, "select abalance from accounts where aid = ?", a); c.close(); sleep(holdMs);
            c = ds.getConnection(); q(c, "update accounts set abalance = abalance + ? where aid = ?", 1, a); }
          else { c.setAutoCommit(false); q(c, "select abalance from accounts where aid = ?", a); sleep(holdMs);
            q(c, "update accounts set abalance = abalance + ? where aid = ?", 1, a); c.commit(); c.setAutoCommit(true); } }
        default -> throw new IllegalArgumentException(w);
      }
    } finally { c.close(); }
    rec[2] = System.nanoTime();
  }

  // ---- what the database looks like while it runs ----
  static long[] procStat() {                                  // {busy ticks on DB cores, total ticks, context switches, steal}
    try { long busy = 0, tot = 0, ctx = 0, st = 0; Set<String> cores = new HashSet<>();
      for (String x : s("dbcores", "0,1").split(",")) cores.add("cpu" + x);
      for (String l : Files.readAllLines(Path.of("/proc/stat"))) { String[] f = l.split("\\s+");
        if (cores.contains(f[0])) { long t = 0; for (int k = 1; k <= 8; k++) t += Long.parseLong(f[k]);
          tot += t; st += Long.parseLong(f[8]); busy += t - Long.parseLong(f[4]) - Long.parseLong(f[5]); }
        if (f[0].equals("ctxt")) ctx = Long.parseLong(f[1]); }
      return new long[]{busy, tot, ctx, st};
    } catch (Exception e) { throw new RuntimeException(e); } }
  static class Sampler extends Thread {
    volatile boolean on = true; double cpu, io, lock, commit, client, idleTx, idle, pending; int n; HikariDataSource ds;
    public void run() {
      try (Connection c = DriverManager.getConnection(s("adminurl", s("url", "jdbc:postgresql://127.0.0.1:5416/postgres")), "postgres", "x"); Statement st = c.createStatement()) {
        if (c.getMetaData().getDatabaseMajorVersion() < 10) return;
        while (on) { PoolLab.sleep(200);
          try (ResultSet r = st.executeQuery("select state, coalesce(wait_event_type,'CPU'), coalesce(wait_event,''), count(*) from pg_stat_activity where backend_type='client backend' and pid<>pg_backend_pid() group by 1,2,3")) {
            while (r.next()) { String a = r.getString(1), t = r.getString(2), e = r.getString(3); int k = r.getInt(4); if (a == null) continue;
              if (a.startsWith("idle in tr")) idleTx += k; else if (a.equals("idle")) idle += k;
              else if (t.equals("CPU")) cpu += k; else if (e.startsWith("WAL")) commit += k; else if (t.equals("IO")) io += k; else if (t.equals("Client")) client += k; else lock += k; } }
          pending += ds.getHikariPoolMXBean().getThreadsAwaitingConnection(); n++; }
      } catch (SQLException e) { System.err.println("sampler: " + e.getMessage()); } } }

  static double pct(long[] v, double p) { return v.length == 0 ? 0 : v[(int) Math.min(v.length - 1, Math.floor(p * v.length))] / 1e6; }
  static String stats(String name, List<long[]> rs, int from, int to) {
    long[] v = rs.stream().mapToLong(r -> r[to] - r[from]).sorted().toArray(); double m = Arrays.stream(v).average().orElse(0) / 1e6;
    return String.format("%s mean %.2f p50 %.2f p95 %.2f p99 %.2f max %.2f", name, m, pct(v, .5), pct(v, .95), pct(v, .99), pct(v, 1)); }

  /** mode=find: the recipe from the post. Start at twice the cores and double. Stop after two doublings in a row that
   *  don't beat the best so far by 10%, and keep that best. (One flat step is not enough: see results/find-one-flat-step.txt.) */
  static void find(String w, int start, int threads, double warm, double secs, int limit) throws Exception {
    double best = 0; int keep = start, flat = 0;
    for (int p = start; p <= limit && flat < 2; p *= 2) { closed(w, p, threads, warm, secs, false); double x = lastTps;
      System.out.printf("%4d connections %6.0f/s%s%n", p, x, best == 0 ? "" : String.format(" %+4.0f%%", 100 * (x / best - 1))); System.out.flush();
      if (x >= best * 1.10) { best = x; keep = p; flat = 0; } else flat++; }
    System.out.printf("keep %d%n", keep); }
  static double lastTps;

  static void closed(String w, int size, int threads, double warm, double secs, boolean print) throws Exception {
    try (HikariDataSource ds = pool(size)) {
      var all = new ConcurrentLinkedQueue<List<long[]>>(); var err = new ConcurrentHashMap<String, LongAdder>();
      long t0 = System.nanoTime(), a = t0 + (long) (warm * 1e9), b = a + (long) (secs * 1e9);
      List<Thread> ts = new ArrayList<>();
      for (int k = 0; k < threads; k++) { Thread t = new Thread(() -> { List<long[]> mine = new ArrayList<>();
          while (System.nanoTime() < b) { think(); long[] r = new long[4]; r[0] = System.nanoTime();
            try { work(ds, w, r); if (r[2] >= a && r[2] < b) mine.add(r); }
            catch (SQLException e) { err.computeIfAbsent(e.getClass().getSimpleName() + ": " + e.getMessage(), x -> new LongAdder()).increment(); } }
          all.add(mine); }); t.start(); ts.add(t); }
      while (System.nanoTime() < a) sleep(1);
      long[] p0 = procStat(); Sampler sm = new Sampler(); sm.ds = ds; sm.start();
      while (System.nanoTime() < b) sleep(1);
      long[] p1 = procStat(); sm.on = false; for (Thread t : ts) t.join(); sm.join();
      List<long[]> rs = new ArrayList<>(); all.forEach(rs::addAll);
      lastTps = rs.size() / secs;
      if (print) report(w, "pool " + size + " threads " + threads, rs, secs, p0, p1, sm, err);
    } }
  static void report(String w, String head, List<long[]> rs, double secs, long[] p0, long[] p1, Sampler m, Map<String, LongAdder> err) {
    int n = Math.max(1, m.n);
    System.out.printf("%s %s | tps %.0f | %s | %s | %s | dbcpu %.0f%% steal %.1f%% ctxsw/s %.0f | sessions: cpu %.1f io %.1f commit %.1f lock %.1f client %.1f idle-in-tx %.1f idle %.1f | pending %.1f%n", w, head, rs.size() / secs,
      stats("total", rs, 0, 2), stats("wait", rs, 0, 1), stats("db", rs, 1, 2), 100.0 * (p1[0] - p0[0]) / (p1[1] - p0[1]), 100.0 * (p1[3] - p0[3]) / (p1[1] - p0[1]), (p1[2] - p0[2]) / secs,
      m.cpu / n, m.io / n, m.commit / n, m.lock / n, m.client / n, m.idleTx / n, m.idle / n, m.pending / n);
    if (i("exact", 0) == 1) System.out.printf("    exact: dbcpu %.2f%% of 2 cores, cpu per request %.3f ms%n", 100.0 * (p1[0] - p0[0]) / (p1[1] - p0[1]), (p1[0] - p0[0]) * 10.0 / rs.size());
    if (w.equals("mixed")) for (int k = 0; k < 2; k++) { int kk = k; List<long[]> x = rs.stream().filter(r -> r[3] == kk).toList(); System.out.println("    " + (k == 0 ? "short" : "long ") + " n " + x.size() + " " + stats("total", x, 0, 2)); }
    err.forEach((k, v) -> System.out.println("    ERR " + v + " x " + k)); System.out.flush(); }

  /** Poisson arrivals. Requests slower than sloMs count as useless ("goodput" leaves them out). */
  static void open(String w, int size, double rate, double secs) throws Exception {
    try (HikariDataSource ds = pool(size); var ex = Executors.newVirtualThreadPerTaskExecutor()) {
      var rs = new ConcurrentLinkedQueue<long[]>(); var err = new ConcurrentHashMap<String, LongAdder>(); var errLat = new ConcurrentLinkedQueue<long[]>();
      long[] p0 = procStat(); Sampler sm = new Sampler(); sm.ds = ds; sm.start();
      long t0 = System.nanoTime(), next = t0, end = t0 + (long) (secs * 1e9); int sent = 0; Random rnd = new Random(7);
      while (next < end) { while (System.nanoTime() < next) Thread.onSpinWait(); long at = next; sent++;
        ex.submit(() -> { long[] r = new long[4]; r[0] = at;
          try { work(ds, w, r); rs.add(r); } catch (SQLException e) { r[2] = System.nanoTime(); errLat.add(r); String m = e.getClass().getSimpleName() + ": " + e.getMessage().replaceAll("after \\d+ms.*", "after Nms"); err.computeIfAbsent(m, x -> new LongAdder()).increment(); } });
        next += (long) (-Math.log(1 - rnd.nextDouble()) / rate * 1e9); }
      long[] p1 = procStat(); ex.shutdown(); ex.awaitTermination(60, TimeUnit.SECONDS); sm.on = false; sm.join();
      double slo = i("sloMs", 1000) * 1e6; long good = rs.stream().filter(r -> r[2] - r[0] <= slo).count();
      report(w, "open pool " + size + " rate " + (int) rate + " timeout " + i("connectionTimeout", 30000), new ArrayList<>(rs), secs, p0, p1, sm, err);
      System.out.printf("    sent %d, answered %d, within %d ms: %d (%.0f%%); failed fast %d %s%n", sent, rs.size(), i("sloMs", 1000), good, 100.0 * good / sent, errLat.size(), stats("fail", new ArrayList<>(errLat), 0, 2));
    } }

  static void burst(int size, int n, int rows, int longs, String out) throws Exception {
    try (HikariDataSource ds = pool(size)) {
      var go = new CountDownLatch(1); List<long[]> rs = Collections.synchronizedList(new ArrayList<>()); List<Thread> ts = new ArrayList<>(); long[] t0 = new long[1];
      for (int k = 0; k < n; k++) { int kk = k; Thread t = new Thread(() -> { try { go.await(); if (longs == 0) {} else if (kk >= longs) sleep(20);
            long[] r = new long[4]; r[0] = t0[0]; r[3] = kk < longs ? 1 : 0;
            Connection c = ds.getConnection(); r[1] = System.nanoTime(); try { sum(c, kk < longs ? i("longRows", 1) : rows); } finally { c.close(); } r[2] = System.nanoTime(); rs.add(r); } catch (Exception e) { System.err.println(e); } }); t.start(); ts.add(t); }
      sleep(300); t0[0] = System.nanoTime(); go.countDown(); for (Thread t : ts) t.join();
      List<long[]> sh = rs.stream().filter(r -> r[3] == 0).toList(), lo = rs.stream().filter(r -> r[3] == 1).toList();
      System.out.printf("burst n %d pool %d | %s | first done %.0f ms last done %.0f ms%n", n, size, stats("total", sh, 0, 2), rs.stream().mapToLong(r -> r[2] - r[0]).min().getAsLong() / 1e6, rs.stream().mapToLong(r -> r[2] - r[0]).max().getAsLong() / 1e6);
      if (longs > 0) System.out.println("    long " + stats("total", lo, 0, 2));
      if (!out.isEmpty()) { StringBuilder b = new StringBuilder(); rs.stream().sorted(Comparator.comparingLong(r -> r[2])).forEach(r -> b.append(String.format("%.1f %.1f%n", (r[1] - r[0]) / 1e6, (r[2] - r[0]) / 1e6))); Files.writeString(Path.of(out), b); }
    } }

  public static void main(String[] a) throws Exception {
    for (String x : a) { int e = x.indexOf('='); A.put(x.substring(0, e), x.substring(e + 1)); }
    cpuRows = i("rows", 5000); longPct = i("longPct", 2); longRows = i("longRows", 500_000); holdMs = i("holdMs", 50); releaseFirst = i("releaseFirst", 0) == 1; bigRows = i("bigRows", 1); bigReads = i("bigReads", 8);
    String w = s("work", "cpu"); int threads = i("threads", 200); double secs = Double.parseDouble(s("secs", "6")), warm = Double.parseDouble(s("warm", "1.5"));
    List<Integer> sizes = new ArrayList<>(); for (String x : s("pools", "1,2,3,4,6,8,10,20,50,100,200").split(",")) sizes.add(Integer.parseInt(x));
    int reps = i("reps", 3); Random order = new Random(i("seed", 42));
    switch (s("mode", "closed")) {
      case "closed" -> { closed(w, sizes.get(sizes.size() / 2), threads, 0, 4, false);   // JIT and cache warm-up, thrown away
        for (int r = 0; r < reps; r++) { Collections.shuffle(sizes, order); for (int p : sizes) closed(w, p, threads, warm, secs, true); } }
      case "find" -> { closed(w, 16, threads, 0, 4, false); for (int r = 0; r < reps; r++) find(w, i("start", 4), threads, warm, secs, i("limit", 256)); }
      case "open" -> { closed(w, 8, 32, 0, 3, false); for (int r = 0; r < reps; r++) for (int p : sizes) open(w, p, Double.parseDouble(s("rate", "100")), secs); }
      case "burst" -> { closed("cpu", 4, 16, 0, 3, false); for (int r = 0; r < reps; r++) for (int p : sizes) burst(p, i("n", 100), cpuRows, i("longs", 0), r == 0 && A.containsKey("out") ? s("out", "") + "-pool" + p + ".txt" : ""); }
    } } }
