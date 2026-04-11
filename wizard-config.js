// wizard-config.js
// ─────────────────────────────────────────────────────────────────────────────
// Edit this file to define your wizard steps and form fields.
//
// WIZARD_STEPS is an array of step objects. Each step has:
//
//   id           – unique identifier (not shown to the user)
//   title        – heading shown at the top of the step
//   instructions – detailed guidance text shown in the blue panel.
//                  Use newlines freely; the text is rendered as-is.
//   fields       – array of field objects (see below)
//
// Field object properties:
//
//   id          – MUST match the {token} in your template.docx exactly
//   label       – displayed above the input
//   type        – one of: text | textarea | date | number | email | tel | select
//   placeholder – hint text inside the input (optional)
//   required    – true | false
//   options     – array of { value, label } objects — only used for type "select"
//
// ─────────────────────────────────────────────────────────────────────────────

// FORM_ID – unique identifier for this form type.
// Different form types (e.g. 'candidate', 'agent_single', 'agent_batch')
// store autosave data separately so they do not interfere with each other.
const FORM_ID = 'default';

const WIZARD_STEPS = [
  {
    id: 'step_example_1',
    title: 'Example Step 1',
    instructions: `Replace this text with your instructions for Step 1.

Explain to the user what information they need to provide, where to find it, and any formatting requirements — e.g. "Enter the date as DD/MM/YYYY" or "Use the name exactly as it appears on the document."

You can use blank lines to break up longer instructions.`,
    fields: [
      {
        id: 'example_text',
        label: 'Example Text Field',
        type: 'text',
        placeholder: 'Enter some text…',
        required: true,
      },
      {
        id: 'example_date',
        label: 'Example Date Field',
        type: 'date',
        placeholder: '',
        required: false,
      },
    ],
  },

  {
    id: 'step_example_2',
    title: 'Example Step 2',
    instructions: `Replace this text with your instructions for Step 2.

Add as many steps as your form needs. Each step maps to a section of your document.`,
    fields: [
      {
        id: 'example_textarea',
        label: 'Example Long-text Field',
        type: 'textarea',
        placeholder: 'Enter a longer description…',
        required: false,
      },
      {
        id: 'example_select',
        label: 'Example Dropdown',
        type: 'select',
        required: true,
        options: [
          { value: 'option_a', label: 'Option A' },
          { value: 'option_b', label: 'Option B' },
          { value: 'option_c', label: 'Option C' },
        ],
      },
    ],
  },
];
