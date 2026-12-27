<!-- case: code-block -->
```
plain text
  indented
```

<!-- case: code-block-language -->
```python
def f(x):
    # a comment
    return x * 2
```

<!-- case: code-block-empty-lines -->
```js
const a = 1;

const b = 2;
```

<!-- case: code-block-unknown-language -->
```mylang
do something
```

<!-- case: code-block-indented -->
    indented code

<!-- case: code-block-with-fence -->
````markdown
```js
x
```
````

<!-- case: code-block-special-characters -->
```html
<p class="a">A & B</p>
```

<!-- case: code-block-tabs -->
```make
all:
	echo done
```

<!-- case: math-inline -->
The formula $a^2 + b^2 = c^2$ holds.

<!-- case: math-display -->
$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

<!-- case: math-fraction-sum -->
$$\sum_{i=1}^{n} \frac{x_i}{n}$$

<!-- case: math-matrix -->
$$\begin{pmatrix} a & b \\ c & d \end{pmatrix}$$

<!-- case: math-greek -->
With $\alpha + \beta \leq \gamma$ and $\sqrt{x}$.

<!-- case: math-fence -->
```math
E = mc^2
```

<!-- case: code-blocks-in-a-row -->
```bash
npm install
```

```json
{ "a": 1 }
```

```
no language
```

```
none here either
```

<!-- case: code-block-language-with-symbols -->
```c#
var a = 1;
```

Between.

```objective-c
int a;
```

<!-- case: code-block-empty -->
```python
```
