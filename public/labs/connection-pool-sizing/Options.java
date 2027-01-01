import com.zaxxer.hikari.*;
import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

/** The options around the pool, one experiment per exp=...  Shares PoolLab's helpers. */
public class Options {
  static HikariDataSource p(String name, int size) { HikariDataSource d = PoolLab.pool(size); return d; }
  static final String REPORT = "select sum(a.abalance) from accounts a, generate_series(1, 12) g";

  /** exp=reports: 500 short requests/s share the database with 6 people running heavy reports. layout=shared:4 or split:4+1 */
  static void reports(String layout, double rate, double secs) throws Exception {
    HikariDataSource shortP, longP; String[] f = layout.split("[:+]");
    shortP = PoolLab.pool(Integer.parseInt(f[1])); longP = f[0].equals("split") ? PoolLab.pool(Integer.parseInt(f[2])) : shortP;
    var rs = new ConcurrentLinkedQueue<long[]>(); var reps = new ConcurrentLinkedQueue<long[]>(); var stop = new AtomicBoolean();
    var ex = Executors.newVirtualThreadPerTaskExecutor(); List<Thread> ts = new ArrayList<>();
    for (int k = 0; k < 6; k++) { Thread t = new Thread(() -> { while (!stop.get()) { long a = System.nanoTime();
        try (Connection c = longP.getConnection()) { PoolLab.q(c, REPORT); } catch (SQLException e) { System.out.println("report: " + e.getMessage()); }
        reps.add(new long[]{a, 0, System.nanoTime()}); PoolLab.sleep(300); } }); t.start(); ts.add(t); }
    PoolLab.sleep(1500); long t0 = System.nanoTime(), next = t0, end = t0 + (long) (secs * 1e9); Random rnd = new Random(7); reps.clear();
    while (next < end) { while (System.nanoTime() < next) Thread.onSpinWait(); long at = next;
      ex.submit(() -> { long[] r = {at, 0, 0, 0}; try { PoolLab.work(shortP, "cpu", r); rs.add(r); } catch (SQLException e) { System.out.println("short: " + e.getMessage()); } });
      next += (long) (-Math.log(1 - rnd.nextDouble()) / rate * 1e9); }
    int done = reps.size(); stop.set(true); ex.shutdown(); ex.awaitTermination(60, TimeUnit.SECONDS); for (Thread t : ts) t.join();
    System.out.printf("reports %-10s | short: n %d %s | reports finished in window %d %s%n", layout, rs.size(), PoolLab.stats("total", new ArrayList<>(rs), 0, 2), done, PoolLab.stats("total", new ArrayList<>(reps), 0, 2));
    shortP.close(); if (longP != shortP) longP.close(); }

  /** exp=nested: every request takes a second connection while still holding its first. */
  static void nested(int threads, int size) throws Exception {
    PoolLab.A.put("connectionTimeout", "3000");
    try (HikariDataSource ds = PoolLab.pool(size)) { var ok = new LongAdder(); var bad = new ConcurrentHashMap<String, LongAdder>(); var bar = new CyclicBarrier(threads); List<Thread> ts = new ArrayList<>(); long t0 = System.nanoTime();
      for (int k = 0; k < threads; k++) { Thread t = new Thread(() -> { try { bar.await(); try (Connection a = ds.getConnection()) { PoolLab.q(a, "select 1"); PoolLab.sleep(20); try (Connection b = ds.getConnection()) { PoolLab.q(b, "select 1"); ok.increment(); } } }
          catch (SQLException e) { bad.computeIfAbsent(e.getMessage(), x -> new LongAdder()).increment(); } catch (Exception e) { throw new RuntimeException(e); } }); t.start(); ts.add(t); }
      for (Thread t : ts) t.join();
      System.out.printf("nested threads %d x 2 connections, pool %d | ok %d | took %.0f ms%n", threads, size, ok.sum(), (System.nanoTime() - t0) / 1e6); bad.forEach((m, n) -> System.out.println("    ERR " + n + " x " + m)); } }

  /** exp=pods: n app instances, each with its own pool, one database. */
  static void pods(int n, int size, double secs) throws Exception {
    List<HikariDataSource> ps = new ArrayList<>(); int fail = 0; String why = "";
    for (int k = 0; k < n; k++) { HikariConfig c = new HikariConfig(); c.setJdbcUrl(PoolLab.s("url", "")); c.setUsername("app"); c.setPassword("x"); c.setMaximumPoolSize(size); c.setConnectionTimeout(5000); c.setInitializationFailTimeout(4000);
      try { ps.add(new HikariDataSource(c)); } catch (Exception e) { fail++; Throwable r = e; while (r.getCause() != null) r = r.getCause(); why = r.getMessage(); }
      PoolLab.sleep(PoolLab.i("podGapMs", 0)); } // a rolling deploy starts pods one after another
    PoolLab.sleep(3000); int total = ps.stream().mapToInt(d -> d.getHikariPoolMXBean().getTotalConnections()).sum();
    try (Connection c = DriverManager.getConnection(PoolLab.s("adminurl", ""), "postgres", "x"); Statement s = c.createStatement(); ResultSet r = s.executeQuery("select count(*) from pg_stat_activity where usename='app'")) { r.next();
      System.out.printf("pods %d x pool %d | pods that failed to start %d %s | app-side connections %d of %d wanted | Postgres backends %d%n", n, size, fail, why, total, n * size, r.getInt(1)); }
    var rs = new ConcurrentLinkedQueue<long[]>(); var err = new ConcurrentHashMap<String, LongAdder>(); List<Thread> ts = new ArrayList<>(); long a = System.nanoTime() + 700_000_000L, b = a + (long) (secs * 1e9); long[] p0 = null;
    for (int k = 0; k < 200; k++) { var ds = ps.get(k % ps.size()); Thread t = new Thread(() -> { while (System.nanoTime() < b) { PoolLab.think(); long[] r = {System.nanoTime(), 0, 0, 0};
        try { PoolLab.work(ds, "cpu", r); if (r[2] >= a && r[2] < b) rs.add(r); } catch (SQLException e) { err.computeIfAbsent(e.getMessage(), x -> new LongAdder()).increment(); } } }); t.start(); ts.add(t); }
    for (Thread t : ts) t.join(); System.out.printf("    tps %.0f %s %s%n", rs.size() / secs, PoolLab.stats("total", new ArrayList<>(rs), 0, 2), PoolLab.stats("db", new ArrayList<>(rs), 1, 2));
    err.forEach((m, c) -> System.out.println("    ERR " + c + " x " + m)); ps.forEach(HikariDataSource::close); }

  /** exp=connect: what a new connection costs, against borrowing one. */
  static void connect() throws Exception {
    long[] v = new long[200]; for (int k = 0; k < 230; k++) { long t = System.nanoTime(); try (Connection c = DriverManager.getConnection(PoolLab.s("url", ""), PoolLab.s("user", "app"), "secret")) { PoolLab.q(c, "select 1"); } if (k >= 30) v[k - 30] = System.nanoTime() - t; } Arrays.sort(v);
    PoolLab.A.put("connectionTimeout", "30000"); long[] w = new long[2000]; try (HikariDataSource ds = PoolLab.pool(1)) { for (int k = 0; k < 4000; k++) { long t = System.nanoTime(); try (Connection c = ds.getConnection()) { PoolLab.q(c, "select 1"); } if (k >= 2000) w[k - 2000] = System.nanoTime() - t; } } Arrays.sort(w);
    System.out.printf("connect + select 1 + close: p50 %.2f ms p99 %.2f ms | borrow + select 1 + return: p50 %.3f ms p99 %.3f ms%n", v[100] / 1e6, v[197] / 1e6, w[1000] / 1e6, w[1980] / 1e6); }

  /** exp=killed: the server closes connections that sit idle; the pool thinks they are fine. */
  static void killed() throws Exception {
    HikariConfig c = new HikariConfig(); c.setJdbcUrl(PoolLab.s("url", "")); c.setUsername("postgres"); c.setPassword("x"); c.setMaximumPoolSize(5); c.setKeepaliveTime(0);
    try (HikariDataSource ds = new HikariDataSource(c); Connection adm = DriverManager.getConnection(PoolLab.s("url", ""), "postgres", "x")) { PoolLab.sleep(1000);
      for (int gap : new int[]{0, 2000}) { // killed right after use, or after it has been quiet for 2 s
        try (Connection x = ds.getConnection()) { PoolLab.q(x, "select 1"); } PoolLab.sleep(gap);
        PoolLab.q(adm, "select pg_terminate_backend(pid) from pg_stat_activity where application_name='PostgreSQL JDBC Driver' and pid<>pg_backend_pid()"); PoolLab.sleep(50);
        long t = System.nanoTime(); String out; try (Connection x = ds.getConnection()) { PoolLab.q(x, "select 1"); out = "ok"; } catch (SQLException e) { out = "FAILED: " + e.getMessage(); }
        System.out.printf("killed, last used %d ms earlier: next request %s in %.1f ms%n", gap + 50, out, (System.nanoTime() - t) / 1e6); PoolLab.sleep(3000); } } }

  public static void main(String[] a) throws Exception {
    for (String x : a) { int e = x.indexOf('='); PoolLab.A.put(x.substring(0, e), x.substring(e + 1)); }
    PoolLab.A.putIfAbsent("url", "jdbc:postgresql://127.0.0.1:5416/postgres"); PoolLab.A.putIfAbsent("adminurl", "jdbc:postgresql://127.0.0.1:5416/postgres"); PoolLab.cpuRows = PoolLab.i("rows", 5000); double secs = Double.parseDouble(PoolLab.s("secs", "10"));
    switch (PoolLab.s("exp", "")) {
      case "reports" -> { PoolLab.closed("cpu", 4, 16, 0, 3, false); for (int r = 0; r < PoolLab.i("reps", 2); r++) for (String l : PoolLab.s("layouts", "shared:4,shared:20,shared:100,split:4+1").split(",")) reports(l, PoolLab.i("rate", 500), secs); }
      case "nested" -> { for (int s : new int[]{8, 9, 16}) nested(8, s); }
      case "pods" -> { for (String l : PoolLab.s("layouts", "10x20").split(",")) pods(Integer.parseInt(l.split("x")[0]), Integer.parseInt(l.split("x")[1]), secs); }
      case "connect" -> connect();
      case "killed" -> killed();
      default -> System.out.println("exp=reports|nested|pods|connect|killed"); } } }
