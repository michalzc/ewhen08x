import Handlebars from 'handlebars';

const SIMPLE_VALUE = /^\{\{\s*([\w.@-]+)\s*\}\}$/;

// HTML ESLint checks markup but treats template expressions as opaque text.
export default {
  rules: {
    // An input saves to the field its name gives, so it must show that field: showing a prepared value (`char.value`)
    // in an input named `….base` writes effects and native modifiers into the stored base on the next save.
    'input-shows-named-field': {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          mismatch:
            'Input "{{name}}" shows "{{value}}": show the field it saves ("{{field}}"), or the save writes the shown value into it.',
        },
      },
      create(context) {
        return {
          Tag(node) {
            if (node.name !== 'input') return;
            const attributes = new Map(
              node.attributes.map(attribute => [attribute.key.value, attribute.value?.value]),
            );
            const name = attributes.get('name');
            const value = attributes.get('value');
            // Document fields only (dialog inputs are not saved to a document), and only a fixed field name.
            if (typeof name !== 'string' || !name.startsWith('system.') || name.includes('{{')) return;
            if (typeof value !== 'string') return;
            const shown = value.match(SIMPLE_VALUE)?.[1];
            if (!shown) return;
            const field = name.split('.').at(-1);
            if (shown.split('.').at(-1) === field) return;
            context.report({
              node,
              messageId: 'mismatch',
              data: { name, value: shown, field },
            });
          },
        };
      },
    },
    'valid-syntax': {
      meta: {
        type: 'problem',
        schema: [],
        messages: { invalid: '{{message}}' },
      },
      create(context) {
        return {
          Program(node) {
            try {
              Handlebars.parse(context.sourceCode.text);
            } catch (error) {
              context.report({
                node,
                messageId: 'invalid',
                data: { message: error.message },
              });
            }
          },
        };
      },
    },
  },
};
