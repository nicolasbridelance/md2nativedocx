# `.drawio` files to import

Written for this project (CC0). `test:oxml-validate` and `test:odf-validate` convert each file here with the CLI
(`x.drawio -o x.docx`, `-o x.odt`) and check the result against the schemas.

- `shapes.drawio`: two pages. White and coloured text in HTML labels, a page name that looks like Markdown, connectors
  attached off the middle of a side, a cylinder, a swimlane, a turned note, crow's-foot ends, and a logic gate, which
  is not drawn as such (one warning expected).
