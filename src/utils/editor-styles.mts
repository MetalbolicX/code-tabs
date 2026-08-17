/**
 * Injects content editor-only styles when the component is viewed in the page editor.
 */
export /**
        *
        */
const injectEditorStyles = (): void => {
  // @ts-expect-error - hsInEditor might be defined globally by HubSpot
  if (typeof window !== "undefined" && window.hsInEditor) {
    /**
     *
     */
    const styleSheet = new CSSStyleSheet();
    styleSheet.replaceSync(`
      /* Content editor only styles injected only when the component is viewed in the page editor. */
      .hs-inline-edit .hs-embed-wrapper[data-mce-embed-content~="<code-block"] .hs-embed-content-wrapper {
          display: block;
          background: rgb(45, 45, 45);
          min-height: 20px;
          padding: 10px;
          line-height:1;
          color: rgb(204, 204, 204);
      }
      .hs-inline-edit .hs-embed-wrapper[data-mce-embed-content~="<code-block"] .hs-embed-content-wrapper:before {
          content:"Please make sure to escape HTML and HubL before using in blog posts.";
          display:block;
          position:relative;
          color:red;
          font-weight: bold;
      }
      .hs-inline-edit .hs-embed-wrapper[data-mce-embed-content~="<code-block"]:hover .hs-embed-content-wrapper:after {
          content:"Use the post preview to see an accurate depiction of how the code block will display.";
          display:block;
          font-size:.9em;
          position:relative;
          color:gray;
          font-style:italic;
      }
    `);
    
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, styleSheet];
  }
};