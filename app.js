// Monaco Editor Configuration
require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });

let editor;

require(['vs/editor/editor.main'], function () {
    // Initialize the editor
    editor = monaco.editor.create(document.getElementById('monaco-editor-container'), {
        value: [
            'function initializeApp() {',
            '    const message = "Welcome to Infinity Editor!";',
            '    console.log(message);',
            '',
            '    // Features included:',
            '    // 1. Full IntelliSense',
            '    // 2. Syntax Highlighting',
            '    // 3. Multi-language Support',
            '    // 4. Premium UI Design',
            '}',
            '',
            'initializeApp();'
        ].join('\n'),
        language: 'javascript',
        theme: 'vs-dark',
        automaticLayout: true,
        fontSize: 14,
        fontFamily: "'JetBrains Mono', monospace",
        minimap: {
            enabled: true,
            scale: 0.75,
            side: 'right'
        },
        scrollbar: {
            vertical: 'visible',
            horizontal: 'visible',
            useShadows: false,
            verticalScrollbarSize: 10,
            horizontalScrollbarSize: 10
        },
        lineNumbers: 'on',
        roundedSelection: true,
        scrollBeyondLastLine: false,
        readOnly: false,
        cursorStyle: 'line',
        cursorBlinking: 'smooth',
        smoothScrolling: true,
        padding: {
            top: 20
        }
    });

    // Update status bar on cursor change
    editor.onDidChangeCursorPosition((e) => {
        const position = editor.getPosition();
        const statusItem = document.querySelector('.status-right .status-item:first-child');
        if (statusItem) {
            statusItem.textContent = `Line ${position.lineNumber}, Column ${position.column}`;
        }
    });

    console.log('Monaco Editor initialized successfully.');
});

// UI Interactivity
document.addEventListener('DOMContentLoaded', () => {
    // Simple tab switching simulation
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const filename = tab.querySelector('span').textContent;
            document.getElementById('active-filename').textContent = filename;
            
            // Switch language based on extension
            if (filename.endsWith('.js')) {
                monaco.editor.setModelLanguage(editor.getModel(), 'javascript');
            } else if (filename.endsWith('.css')) {
                monaco.editor.setModelLanguage(editor.getModel(), 'css');
            } else if (filename.endsWith('.html')) {
                monaco.editor.setModelLanguage(editor.getModel(), 'html');
            }
        });
    });

    // Sidebar icons interactivity
    const iconGroups = document.querySelectorAll('.icon-group:not(.bottom)');
    iconGroups.forEach(group => {
        group.addEventListener('click', () => {
            iconGroups.forEach(g => g.classList.remove('active'));
            group.classList.add('active');
        });
    });
});
