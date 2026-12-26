create table accounts(aid int primary key, bid int, abalance int, filler char(84));
insert into accounts select g, 1 + g/100000, (g*37)%1000, '' from generate_series(1,1000000) g;
create table history(aid int, delta int, mtime timestamp);
vacuum analyze accounts;
