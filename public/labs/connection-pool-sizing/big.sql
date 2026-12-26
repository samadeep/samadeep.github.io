create table big(id int primary key, pad text) ;
alter table big alter pad set storage plain;
insert into big select g, repeat(md5(g::text), 30) from generate_series(1,6000000) g;
vacuum analyze big;
select pg_size_pretty(pg_table_size('big')), pg_size_pretty(pg_indexes_size('big'));
