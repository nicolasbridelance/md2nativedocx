<!-- case: link -->
Read the [documentation](https://example.org/docs?a=1&b=2#part).

<!-- case: link-bare -->
Go to <https://example.org>.

<!-- case: link-email -->
Write to <someone@example.org>.

<!-- case: link-title -->
A [link](https://example.org "Its title").

<!-- case: link-formatted -->
A [**bold** link](https://example.org).

<!-- case: link-reference -->
A [link][ref] by reference.

[ref]: https://example.org

<!-- case: link-relative -->
See the [other page](other.md).

<!-- case: footnote -->
A claim[^1].

[^1]: Its source.

<!-- case: footnote-named -->
A claim[^source].

[^source]: Its source.

<!-- case: footnote-inline -->
A claim^[Its source.].

<!-- case: footnotes-several -->
One[^1] and two[^2].

[^1]: First, with **bold**.

[^2]: Second, with a [link](https://example.org).

<!-- case: footnote-paragraphs -->
A claim[^1].

[^1]: First paragraph.

    Second paragraph.

<!-- case: link-to-bookmark -->
[]{#Foo}The target.

[Back to it](#Foo), [nowhere](#gone).
