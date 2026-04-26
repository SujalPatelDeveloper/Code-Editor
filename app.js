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
        },
        snippetSuggestions: 'top',
        suggestSelection: 'first',
        wordBasedSuggestions: 'all',
        suggest: {
            showSnippets: true,
            showWords: true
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

    // Initialize Emmet 2.0
    if (typeof emmetMonaco !== 'undefined') {
        emmetMonaco.emmetHTML(monaco, ['html']);
        emmetMonaco.emmetCSS(monaco, ['css']);
        emmetMonaco.emmetJSX(monaco, ['javascript']);
        console.log('Emmet 2.0 initialized for HTML, CSS, and JS.');
    }

    // Add VS Code-like Shortcuts
    // Save Shortcut (Ctrl+S)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, function () {
        logToConsole('success', 'File saved locally!');
        // In a real app, you would send this to a backend
    });

    // Run Shortcut (Ctrl+Enter or Cmd+Enter)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
        const runBtn = document.getElementById('run-btn');
        if (runBtn) runBtn.click();
    });

    // Format Shortcut (Shift+Alt+F)
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, function () {
        editor.getAction('editor.action.formatDocument').run();
    });
});

// Console Interception Logic
const consoleOutput = document.getElementById('console-output');
const originalLog = console.log;
const originalError = console.error;
const originalWarn = console.warn;
const originalInfo = console.info;

function logToConsole(type, ...args) {
    const line = document.createElement('div');
    line.className = `console-line ${type}`;
    
    const timestamp = document.createElement('span');
    timestamp.className = 'timestamp';
    timestamp.textContent = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    const content = document.createElement('span');
    content.textContent = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
    ).join(' ');
    
    line.appendChild(timestamp);
    line.appendChild(content);
    consoleOutput.appendChild(line);
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
    
    // Also log to original console
    if (type === 'log') originalLog.apply(console, args);
    else if (type === 'error') originalError.apply(console, args);
    else if (type === 'warn') originalWarn.apply(console, args);
    else if (type === 'info' || type === 'success') originalInfo.apply(console, args);
}

// Override global console
window.console.log = (...args) => logToConsole('log', ...args);
window.console.error = (...args) => logToConsole('error', ...args);
window.console.warn = (...args) => logToConsole('warn', ...args);
window.console.info = (...args) => logToConsole('info', ...args);

// File State Management
const files = {
    'main.js': {
        content: [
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
        language: 'javascript'
    },
    'style.css': {
        content: [
            '/* Infinity Editor Styles */',
            'body {',
            '    margin: 0;',
            '    padding: 0;',
            '    background: #0d1117;',
            '    color: white;',
            '}'
        ].join('\n'),
        language: 'css'
    },
    'index.html': {
        content: [
            '<!DOCTYPE html>',
            '<html>',
            '<head>',
            '    <title>Output</title>',
            '</head>',
            '<body>',
            '    <h1>Hello World</h1>',
            '</body>',
            '</html>'
        ].join('\n'),
        language: 'html'
    }
};

let activeFile = 'main.js';
let openFiles = ['main.js', 'style.css'];

// UI Interactivity
document.addEventListener('DOMContentLoaded', () => {
    const runBtn = document.getElementById('run-btn');
    const previewBtn = document.getElementById('preview-btn');
    const terminalContainer = document.getElementById('terminal-container');
    const terminalHeader = document.querySelector('.terminal-header');
    const clearBtn = document.getElementById('clear-console');
    const closeBtn = document.getElementById('close-terminal');
    const tabsBar = document.getElementById('tabs-bar');
    const fileTree = document.getElementById('file-tree');
    const newFileBtn = document.getElementById('new-file-btn');
    const newFolderBtn = document.getElementById('new-folder-btn');

    let previewWindow = null;
    let folders = ['SRC', 'ASSETS'];

    // Initial render
    renderExplorer();
    renderTabs();

    // Render Explorer Function
    function renderExplorer() {
        fileTree.innerHTML = '';

        // Render Folders
        folders.forEach(folderName => {
            const folderItem = document.createElement('div');
            folderItem.className = 'tree-item folder open';
            folderItem.innerHTML = `
                <i class="fas fa-chevron-down"></i>
                <span class="folder-name">${folderName}</span>
                <i class="fas fa-trash delete-file" title="Delete Folder" style="margin-left: auto;"></i>
            `;
            
            folderItem.querySelector('.delete-file').addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`Delete folder ${folderName}?`)) {
                    folders = folders.filter(f => f !== folderName);
                    renderExplorer();
                }
            });

            fileTree.appendChild(folderItem);
        });

        // Render Files
        Object.keys(files).forEach(filename => {
            const fileItem = document.createElement('div');
            fileItem.className = `tree-item file ${filename === activeFile ? 'active' : ''}`;
            
            const iconClass = filename.endsWith('.js') ? 'fab fa-js-square' : 
                             filename.endsWith('.css') ? 'fab fa-css3-alt' : 'fab fa-html5';
            const iconColor = filename.endsWith('.js') ? '#f7df1e' : 
                             filename.endsWith('.css') ? '#264de4' : '#e34c26';

            fileItem.innerHTML = `
                <i class="${iconClass}" style="color: ${iconColor};"></i>
                <span>${filename}</span>
                <i class="fas fa-trash delete-file" title="Delete File"></i>
            `;

            fileItem.addEventListener('click', (e) => {
                if (e.target.classList.contains('delete-file')) {
                    confirmDelete(filename);
                } else {
                    switchFile(filename);
                }
            });

            fileTree.appendChild(fileItem);
        });
    }

    // New File/Folder Creation
    function showInput(type) {
        const inputContainer = document.createElement('div');
        inputContainer.className = 'file-input-container';
        
        const input = document.createElement('input');
        input.className = 'file-name-input';
        input.placeholder = type === 'file' ? 'new-file.js' : 'new-folder';
        
        inputContainer.appendChild(input);
        fileTree.appendChild(inputContainer);
        input.focus();

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const name = input.value.trim();
                if (name) {
                    if (type === 'file') {
                        if (!files[name]) {
                            const ext = name.split('.').pop();
                            files[name] = {
                                content: '',
                                language: ext === 'js' ? 'javascript' : ext === 'css' ? 'css' : 'html'
                            };
                            inputContainer.remove();
                            renderExplorer();
                            switchFile(name);
                        } else {
                            logToConsole('error', 'File already exists!');
                        }
                    } else {
                        if (!folders.includes(name)) {
                            folders.push(name);
                            inputContainer.remove();
                            renderExplorer();
                        } else {
                            logToConsole('error', 'Folder already exists!');
                        }
                    }
                }
            } else if (e.key === 'Escape') {
                inputContainer.remove();
            }
        });

        input.addEventListener('blur', () => {
            setTimeout(() => {
                if (inputContainer.parentNode) inputContainer.remove();
            }, 100);
        });
    }

    newFileBtn.addEventListener('click', () => showInput('file'));
    newFolderBtn.addEventListener('click', () => showInput('folder'));

    function confirmDelete(filename) {
        if (confirm(`Are you sure you want to delete ${filename}?`)) {
            // Remove from state
            delete files[filename];
            
            // Remove from openFiles
            openFiles = openFiles.filter(f => f !== filename);
            
            // Handle active file change
            if (activeFile === filename) {
                if (openFiles.length > 0) {
                    switchFile(openFiles[openFiles.length - 1]);
                } else {
                    activeFile = null;
                    document.getElementById('active-filename').textContent = 'No File';
                    editor.setValue('');
                }
            }
            
            renderExplorer();
            renderTabs();
            logToConsole('warn', `${filename} deleted.`);
        }
    }

    // Run Code Function
    function runCode() {
        if (!activeFile) return;
        const code = editor.getValue();
        const filename = activeFile;
        
        terminalContainer.classList.remove('collapsed');
        logToConsole('info', `Running ${filename}...`);
        
        if (filename.endsWith('.js')) {
            try {
                const script = new Function(code);
                script();
                logToConsole('success', 'Execution finished successfully.');
            } catch (err) {
                logToConsole('error', `Error: ${err.message}`);
            }
        } else if (filename.endsWith('.html')) {
            openLivePreview();
        } else {
            logToConsole('warn', `Run is only supported for JavaScript and HTML files.`);
        }
    }

    // Live Preview Logic
    function openLivePreview() {
        if (previewWindow && !previewWindow.closed) {
            previewWindow.focus();
        } else {
            previewWindow = window.open('', '_blank');
        }
        updatePreview();
    }

    function updatePreview() {
        if (!previewWindow || previewWindow.closed) return;

        // Save current editor content to state first
        if (activeFile && files[activeFile]) {
            files[activeFile].content = editor.getValue();
        }

        const html = files['index.html'].content;
        const css = files['style.css'].content;
        const js = files['main.js'].content;

        const combinedContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>${css}</style>
            </head>
            <body>
                ${html}
                <script>${js}<\/script>
            </body>
            </html>
        `;

        previewWindow.document.open();
        previewWindow.document.write(combinedContent);
        previewWindow.document.close();
        
        // Update title to indicate it's a live preview
        previewWindow.document.title = "Live Preview | Infinity Editor";
    }

    runBtn.addEventListener('click', runCode);
    previewBtn.addEventListener('click', openLivePreview);

    // Auto-update preview on content change
    require(['vs/editor/editor.main'], function () {
        // Wait for editor to be initialized
        const checkEditor = setInterval(() => {
            if (editor) {
                clearInterval(checkEditor);
                editor.onDidChangeModelContent(() => {
                    if (previewWindow && !previewWindow.closed) {
                        // Throttle/Debounce could be added here for performance
                        updatePreview();
                    }
                });
            }
        }, 100);
    });

    // Terminal Controls
    terminalHeader.addEventListener('click', (e) => {
        if (e.target.closest('.terminal-actions')) return;
        terminalContainer.classList.toggle('collapsed');
    });

    clearBtn.addEventListener('click', () => {
        consoleOutput.innerHTML = '';
    });

    closeBtn.addEventListener('click', () => {
        terminalContainer.classList.add('collapsed');
    });

    // Render Tabs Function
    function renderTabs() {
        tabsBar.innerHTML = '';
        openFiles.forEach(filename => {
            const tab = document.createElement('div');
            tab.className = `tab ${filename === activeFile ? 'active' : ''}`;
            
            const iconClass = filename.endsWith('.js') ? 'fab fa-js-square' : 
                             filename.endsWith('.css') ? 'fab fa-css3-alt' : 'fab fa-html5';
            
            tab.innerHTML = `
                <i class="${iconClass}"></i>
                <span>${filename}</span>
                <i class="fas fa-times close-tab" data-filename="${filename}"></i>
            `;
            
            tab.addEventListener('click', (e) => {
                if (e.target.classList.contains('close-tab')) {
                    closeFile(filename);
                } else {
                    switchFile(filename);
                }
            });
            
            tabsBar.appendChild(tab);
        });

        if (openFiles.length === 0) {
            document.getElementById('monaco-editor-container').style.display = 'none';
            // Optional: Show a placeholder div
            if (!document.getElementById('no-file-placeholder')) {
                const placeholder = document.createElement('div');
                placeholder.id = 'no-file-placeholder';
                placeholder.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: var(--text-muted); opacity: 0.5;">
                        <i class="fas fa-code" style="font-size: 4rem; margin-bottom: 20px;"></i>
                        <p>No file open. Select a file from the explorer to begin.</p>
                    </div>
                `;
                placeholder.style.height = '100%';
                document.querySelector('.editor-section').appendChild(placeholder);
            }
        } else {
            document.getElementById('monaco-editor-container').style.display = 'block';
            const placeholder = document.getElementById('no-file-placeholder');
            if (placeholder) placeholder.remove();
        }
    }

    // File Switching Logic
    function switchFile(filename) {
        if (activeFile && files[activeFile]) {
            files[activeFile].content = editor.getValue();
        }
        
        activeFile = filename;
        
        // Add to openFiles if not already there
        if (!openFiles.includes(filename)) {
            openFiles.push(filename);
        }
        
        // Update UI
        document.getElementById('active-filename').textContent = filename || 'No File';
        
        renderTabs();
        renderExplorer();

        // Update Explorer
        document.querySelectorAll('.file-tree .file').forEach(fileItem => {
            const itemName = fileItem.querySelector('span').textContent;
            if (itemName === filename) {
                fileItem.classList.add('active');
            } else {
                fileItem.classList.remove('active');
            }
        });

        // Update Editor
        if (filename && files[filename]) {
            editor.setValue(files[filename].content);
            const languageId = files[filename].language;
            monaco.editor.setModelLanguage(editor.getModel(), languageId);
            
            // Update status bar language text
            const statusLang = document.getElementById('status-language');
            if (statusLang) {
                statusLang.textContent = languageId === 'javascript' ? 'JavaScript' : 
                                       languageId === 'html' ? 'HTML' : 
                                       languageId === 'css' ? 'CSS' : languageId;
            }
        }
    }

    // Close File Logic
    function closeFile(filename) {
        openFiles = openFiles.filter(f => f !== filename);
        
        if (activeFile === filename) {
            if (openFiles.length > 0) {
                switchFile(openFiles[openFiles.length - 1]);
            } else {
                activeFile = null;
                document.getElementById('active-filename').textContent = 'No File';
                renderTabs();
            }
        } else {
            renderTabs();
        }
    }

    // Explorer switching
    document.querySelectorAll('.file-tree .file').forEach(fileItem => {
        fileItem.addEventListener('click', () => {
            const filename = fileItem.querySelector('span').textContent;
            switchFile(filename);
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
