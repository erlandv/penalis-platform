import { Node } from '@tiptap/react';

export const ImageFigure = Node.create({
  name: 'imageFigure',
  group: 'block',
  content: 'image imageCaption',
  isolating: true,
  parseHTML() {
    return [{
      tag: 'figure',
      getAttrs: (element) => element.children.length === 2
        && element.firstElementChild?.matches('img[src]')
        && element.lastElementChild?.matches('figcaption') ? {} : false,
    }];
  },
  renderHTML() {
    return ['figure', 0];
  },
});

export const ImageCaption = Node.create({
  name: 'imageCaption',
  content: 'inline*',
  parseHTML() {
    return [{ tag: 'figcaption', context: 'imageFigure/' }];
  },
  renderHTML() {
    return ['figcaption', 0];
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from } = this.editor.state.selection;
        if ($from.parent.type !== this.type) return false;

        const after = $from.after($from.depth - 1);
        const chain = this.editor.chain();
        if (this.editor.state.doc.nodeAt(after)?.type.name !== 'paragraph') {
          chain.insertContentAt(after, { type: 'paragraph' });
        }
        return chain.setTextSelection(after + 1).scrollIntoView().run();
      },
    };
  },
});
