import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { MySQL, sql } from '@codemirror/lang-sql';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';

const MUSEUM_SCHEMA: Record<string, readonly string[]> = {
  empleados: ['id', 'nombre', 'puesto', 'salario', 'estatura_cm'],
  salas: ['id', 'nombre', 'piso'],
  accesos: ['id', 'empleado_id', 'sala_id', 'fecha_hora'],
  llamadas: ['id', 'origen_id', 'destino_id', 'fecha_hora', 'duracion_seg'],
  depositos: ['id', 'empleado_id', 'fecha', 'monto', 'concepto'],
};

export class SqlEditorPanel {
  private view: EditorView;

  constructor(container: HTMLElement, onRun: () => void, initialValue = '') {
    const runKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Enter',
          run: () => {
            onRun();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          run: () => {
            onRun();
            return true;
          },
        },
        {
          key: 'Shift-Enter',
          run: (view) => {
            view.dispatch(view.state.replaceSelection('\n'));
            return true;
          },
        },
      ]),
    );

    const state = EditorState.create({
      doc: initialValue,
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        sql({ dialect: MySQL, schema: MUSEUM_SCHEMA, upperCaseKeywords: true }),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        oneDark,
        runKeymap,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        placeholder('Escribe tu consulta MySQL aquí... (Enter para ejecutar, Shift+Enter nueva línea)'),
        EditorView.theme({
          '&': {
            fontSize: '14px',
            minHeight: '132px',
            maxHeight: '240px',
            borderRadius: '8px',
            border: '1px solid #2b3a4f',
            backgroundColor: '#0b1018',
          },
          '.cm-scroller': {
            overflow: 'auto',
            fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
          },
          '.cm-content': {
            padding: '10px 6px',
          },
          '&.cm-focused': {
            outline: '2px solid #4ee1a0',
          },
        }),
      ],
    });

    this.view = new EditorView({ state, parent: container });
  }

  public getValue(): string {
    return this.view.state.doc.toString();
  }

  public setValue(text: string): void {
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: text },
    });
  }

  public focus(): void {
    this.view.focus();
  }

  public destroy(): void {
    this.view.destroy();
  }
}
