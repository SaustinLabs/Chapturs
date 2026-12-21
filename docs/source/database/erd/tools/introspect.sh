#!/usr/bin/env bash
cd /opt/chapturs || exit 1
DBURL=$(grep -m1 '^DIRECT_URL=' .env | cut -d= -f2- | tr -d "'\"")
psql "$DBURL" -At -v ON_ERROR_STOP=1 <<'SQL'
WITH ns AS (SELECT oid FROM pg_namespace WHERE nspname='public'),
att AS (SELECT attrelid, attnum, attname FROM pg_attribute WHERE attnum>0 AND NOT attisdropped)
SELECT json_build_object(
'tables', (SELECT json_agg(json_build_object('name',c.relname,'rls',c.relrowsecurity) ORDER BY c.relname)
           FROM pg_class c WHERE c.relnamespace=(SELECT oid FROM ns) AND c.relkind='r'),
'columns', (SELECT json_agg(json_build_object('tbl',c.relname,'col',a.attname,'num',a.attnum,'type',format_type(a.atttypid,a.atttypmod),'notnull',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid)) ORDER BY c.relname,a.attnum)
           FROM pg_class c JOIN ns ON c.relnamespace=ns.oid JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
           LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
           WHERE c.relkind='r' AND c.relname NOT LIKE '\_prisma%'),
'constraints', (SELECT json_agg(json_build_object('name',con.conname,'type',con.contype,'tbl',cl.relname,
               'cols',(SELECT json_agg(a.attname ORDER BY k.ord) FROM unnest(con.conkey) WITH ORDINALITY k(attnum,ord) JOIN att a ON a.attrelid=con.conrelid AND a.attnum=k.attnum),
               'reftbl',(SELECT relname FROM pg_class WHERE oid=con.confrelid),
               'refcols',(SELECT json_agg(a.attname ORDER BY k.ord) FROM unnest(con.confkey) WITH ORDINALITY k(attnum,ord) JOIN att a ON a.attrelid=con.confrelid AND a.attnum=k.attnum),
               'ondelete',con.confdeltype) ORDER BY cl.relname)
               FROM pg_constraint con JOIN pg_class cl ON cl.oid=con.conrelid
               WHERE cl.relnamespace=(SELECT oid FROM ns) AND con.contype IN ('p','f','u')),
'uniqidx', (SELECT json_agg(json_build_object('tbl',c.relname,'name',i.relname,
             'cols',(SELECT json_agg(a.attname ORDER BY k.ord) FROM unnest(ix.indkey::int2[]) WITH ORDINALITY k(attnum,ord) JOIN att a ON a.attrelid=c.oid AND a.attnum=k.attnum),
             'pred', pg_get_expr(ix.indpred, ix.indrelid)))
           FROM pg_index ix JOIN pg_class i ON i.oid=ix.indexrelid JOIN pg_class c ON c.oid=ix.indrelid
           WHERE c.relnamespace=(SELECT oid FROM ns) AND ix.indisunique AND NOT ix.indisprimary
             AND NOT EXISTS (SELECT 1 FROM pg_constraint con WHERE con.conindid=ix.indexrelid))
);
SQL
