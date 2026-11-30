# Architecture : textes

```mermaid
architecture-beta
group g(cloud)["Production &amp; co<br/>eu-west"]
service a(server)["API &amp; web<br/>front"] in g
service b(database)["Rock #amp; roll #9829;"] in g
service c(disk)[Backups] in g
service d"T &amp; U<br/>V" in g
a:R -["reads &amp; writes<br/>over TLS"]- L:b
b:B -["nightly<br/>copy"]-> T:c
a:B --> T:d
```

## Groupes empilés et imbriqués

```mermaid
architecture-beta
group out(cloud)["Outer<br/>second line"]
group in1(server)["Inner<br/>two<br/>three"] in out
service top(server)[Top] in out
service low(database)[Low] in in1
top:B --> T:low
```
