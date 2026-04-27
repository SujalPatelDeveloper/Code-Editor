// Monaco Editor Configuration
require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });

let editor;

require(['vs/editor/editor.main'], function () {
    editor = monaco.editor.create(document.getElementById('monaco-editor-container'), {
        value: 'function initializeApp() {\n    console.log("Welcome to Infinity Editor!");\n}\ninitializeApp();',
        language: 'javascript',
        theme: localStorage.getItem('editor-theme') === 'light' ? 'vs' : 'vs-dark',
        automaticLayout: true,
        fontSize: 14,
        fontFamily: "'JetBrains Mono', monospace",
        minimap: { enabled: true, scale: 0.75 },
        scrollbar: { vertical: 'visible', horizontal: 'visible', verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
        lineNumbers: 'on',
        roundedSelection: true,
        scrollBeyondLastLine: false,
        smoothScrolling: true,
        padding: { top: 20 },
        suggest: { showSnippets: true, showWords: true }
    });

    editor.onDidChangeCursorPosition(() => {
        const position = editor.getPosition();
        const statusItem = document.querySelector('.status-right .status-item:first-child');
        if (statusItem) statusItem.textContent = `Line ${position.lineNumber}, Column ${position.column}`;
    });

    if (typeof emmetMonaco !== 'undefined') {
        emmetMonaco.emmetHTML(monaco, ['html']);
        emmetMonaco.emmetCSS(monaco, ['css']);
        emmetMonaco.emmetJSX(monaco, ['javascript']);
    }

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        if (window.saveCurrentFile) window.saveCurrentFile();
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        const btn = document.getElementById('run-btn');
        if (btn) btn.click();
    });

    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => {
        editor.getAction('editor.action.formatDocument').run();
    });
});

// Console Logic
const consoleOutput = document.getElementById('console-output');
const originalLog = console.log;
const originalError = console.error;

function logToConsole(type, ...args) {
    const line = document.createElement('div');
    line.className = `console-line ${type}`;
    const content = document.createElement('span');
    content.textContent = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)).join(' ');
    line.appendChild(content);
    consoleOutput.appendChild(line);
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
    if (type === 'log') originalLog.apply(console, args);
    else if (type === 'error') originalError.apply(console, args);
}

window.console.log = (...args) => logToConsole('log', ...args);
window.console.error = (...args) => logToConsole('error', ...args);

// State
let fileSystem = [
    {
        id: '1', name: 'src', type: 'folder', isOpen: true,
        children: [{ id: '2', name: 'main.js', type: 'file', content: 'console.log("Hello World");', language: 'javascript' }]
    },
    { id: '3', name: 'index.html', type: 'file', content: '<!DOCTYPE html><html><body><h1>Hello</h1></body></html>', language: 'html' },
    { id: '4', name: 'style.css', type: 'file', content: 'body { color: white; }', language: 'css' }
];

let activeFileId = '2';
let openFileIds = ['2', '3', '4'];
let draggedItemId = null;
let clipboard = null;
let contextTargetId = null;
let previewWindow = null;

// Helpers
function findNodeById(id, nodes = fileSystem) {
    for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children) {
            const found = findNodeById(id, node.children);
            if (found) return found;
        }
    }
    return null;
}

function findParentNode(id, nodes = fileSystem, parent = null) {
    for (const node of nodes) {
        if (node.id === id) return parent;
        if (node.children) {
            const found = findParentNode(id, node.children, node);
            if (found) return found;
        }
    }
    return null;
}

function getUniqueId() { return Math.random().toString(36).substr(2, 9); }

function getLanguageByExtension(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const map = { 'js': 'javascript', 'ts': 'typescript', 'html': 'html', 'css': 'css', 'json': 'json', 'md': 'markdown', 'py': 'python' };
    return map[ext] || 'plaintext';
}

function getIconByExtension(filename, isFolder, isOpen) {
    if (isFolder) return isOpen ? 'fas fa-folder-open' : 'fas fa-folder';
    const ext = filename.split('.').pop().toLowerCase();
    const map = {
        'js': { class: 'fab fa-js-square', color: '#f7df1e' },
        'html': { class: 'fab fa-html5', color: '#e34c26' },
        'css': { class: 'fab fa-css3-alt', color: '#264de4' },
        'default': { class: 'fas fa-file', color: '#8b949e' }
    };
    return map[ext] || map['default'];
}

// UI Setup
document.addEventListener('DOMContentLoaded', () => {
    const fileTree = document.getElementById('file-tree');
    const tabsBar = document.getElementById('tabs-bar');
    const contextMenu = document.getElementById('context-menu');

    // Initial load
    setTimeout(() => {
        renderExplorer();
        renderTabs();
        switchFile(activeFileId);
    }, 500);

    function renderExplorer() {
        fileTree.innerHTML = '';
        function renderNodes(nodes, container) {
            nodes.sort((a, b) => a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1);
            nodes.forEach(node => {
                const item = document.createElement('div');
                item.className = `tree-item ${node.type} ${node.id === activeFileId ? 'active' : ''} ${node.isOpen ? 'open' : ''}`;
                const icon = getIconByExtension(node.name, node.type === 'folder', node.isOpen);
                item.innerHTML = `
                    <i class="fas fa-chevron-right chevron"></i>
                    <i class="${icon.class}" style="color: ${icon.color || 'inherit'}"></i>
                    <span>${node.name}</span>
                    <i class="fas fa-times delete-file"></i>
                `;
                item.draggable = true;
                
                item.addEventListener('dragstart', (e) => { draggedItemId = node.id; e.dataTransfer.setData('text', node.id); item.style.opacity = '0.5'; });
                item.addEventListener('dragend', () => item.style.opacity = '1');
                item.addEventListener('dragover', (e) => { e.preventDefault(); if (node.type === 'folder') item.classList.add('drag-over'); });
                item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
                item.addEventListener('drop', (e) => {
                    e.preventDefault(); item.classList.remove('drag-over');
                    const targetId = node.type === 'folder' ? node.id : findParentNode(node.id)?.id || null;
                    if (draggedItemId && draggedItemId !== targetId) moveNode(draggedItemId, targetId);
                });

                item.addEventListener('click', (e) => {
                    if (e.target.classList.contains('delete-file')) deleteNode(node.id);
                    else if (node.type === 'folder') { node.isOpen = !node.isOpen; renderExplorer(); }
                    else switchFile(node.id);
                });
                item.addEventListener('contextmenu', (e) => { e.preventDefault(); showContextMenu(e, node.id); });
                container.appendChild(item);
                if (node.type === 'folder' && node.isOpen) {
                    const children = document.createElement('div');
                    children.className = 'tree-children';
                    renderNodes(node.children, children);
                    container.appendChild(children);
                }
            });
        }
        renderNodes(fileSystem, fileTree);
    }

    function renderTabs() {
        tabsBar.innerHTML = '';
        openFileIds.forEach(id => {
            const node = findNodeById(id);
            if (!node) return;
            const tab = document.createElement('div');
            tab.className = `tab ${id === activeFileId ? 'active' : ''}`;
            const icon = getIconByExtension(node.name, false);
            tab.innerHTML = `<i class="${icon.class}" style="color: ${icon.color}"></i><span>${node.name}</span><i class="fas fa-times close-tab"></i>`;
            tab.addEventListener('click', (e) => {
                if (e.target.classList.contains('close-tab')) { e.stopPropagation(); closeFile(id); }
                else switchFile(id);
            });
            tabsBar.appendChild(tab);
        });
    }

    function switchFile(id) {
        if (!id) return;
        const node = findNodeById(id);
        if (!node || node.type !== 'file') return;
        if (activeFileId && editor) {
            const oldNode = findNodeById(activeFileId);
            if (oldNode) oldNode.content = editor.getValue();
        }
        activeFileId = id;
        if (!openFileIds.includes(id)) openFileIds.push(id);
        document.getElementById('active-filename').textContent = node.name;
        renderTabs(); renderExplorer();
        if (editor) {
            editor.setValue(node.content);
            monaco.editor.setModelLanguage(editor.getModel(), node.language);
        }
    }

    function closeFile(id) {
        openFileIds = openFileIds.filter(fid => fid !== id);
        if (activeFileId === id) {
            if (openFileIds.length > 0) switchFile(openFileIds[openFileIds.length - 1]);
            else { activeFileId = null; document.getElementById('active-filename').textContent = 'No File'; renderTabs(); }
        } else renderTabs();
    }

    // Core Operations
    function createNewItem(type, parentId = null) {
        const name = prompt(`Enter ${type} name:`, type === 'file' ? 'new-file.js' : 'new-folder');
        if (!name) return;
        const newItem = { id: getUniqueId(), name, type, isOpen: true };
        if (type === 'file') { newItem.content = ''; newItem.language = getLanguageByExtension(name); }
        else newItem.children = [];
        if (parentId) { const p = findNodeById(parentId); if (p && p.type === 'folder') p.children.push(newItem); }
        else fileSystem.push(newItem);
        renderExplorer();
        if (type === 'file') switchFile(newItem.id);
    }

    function deleteNode(id) {
        const node = findNodeById(id);
        if (!node || !confirm(`Delete ${node.name}?`)) return;
        const parent = findParentNode(id);
        if (parent) parent.children = parent.children.filter(n => n.id !== id);
        else fileSystem = fileSystem.filter(n => n.id !== id);
        openFileIds = openFileIds.filter(fid => fid !== id);
        if (activeFileId === id) {
            if (openFileIds.length > 0) switchFile(openFileIds[openFileIds.length - 1]);
            else { activeFileId = null; editor.setValue(''); }
        }
        renderExplorer(); renderTabs();
    }

    function renameNode(id) {
        const node = findNodeById(id);
        if (!node) return;
        const newName = prompt(`Rename ${node.name} to:`, node.name);
        if (newName && newName !== node.name) {
            node.name = newName;
            if (node.type === 'file') node.language = getLanguageByExtension(newName);
            renderExplorer(); renderTabs();
            if (id === activeFileId) document.getElementById('active-filename').textContent = newName;
        }
    }

    function moveNode(id, targetId) {
        const node = findNodeById(id);
        const oldParent = findParentNode(id);
        const newParent = targetId ? findNodeById(targetId) : null;
        if (!node || id === targetId) return;
        if (oldParent) oldParent.children = oldParent.children.filter(n => n.id !== id);
        else fileSystem = fileSystem.filter(n => n.id !== id);
        if (newParent && newParent.type === 'folder') { newParent.children.push(node); newParent.isOpen = true; }
        else fileSystem.push(node);
        renderExplorer();
    }

    function collapseAll(nodes = fileSystem) {
        nodes.forEach(n => { if (n.type === 'folder') { n.isOpen = false; if (n.children) collapseAll(n.children); } });
        renderExplorer();
    }

    function copyNode(id) {
        const node = findNodeById(id);
        if (!node) return;
        const clone = JSON.parse(JSON.stringify(node));
        const regen = (n) => { n.id = getUniqueId(); if (n.children) n.children.forEach(regen); };
        regen(clone);
        clipboard = { node: clone };
        logToConsole('info', `Copied ${node.name}`);
    }

    function pasteNode(parentId) {
        if (!clipboard) return;
        const target = parentId ? findNodeById(parentId) : null;
        const node = JSON.parse(JSON.stringify(clipboard.node));
        const regen = (n) => { n.id = getUniqueId(); if (n.children) n.children.forEach(regen); };
        regen(node);
        if (target && target.type === 'folder') { target.children.push(node); target.isOpen = true; }
        else fileSystem.push(node);
        renderExplorer();
    }

    // Native FS
    async function openFolder() {
        try {
            if (!window.showDirectoryPicker) return alert('Insecure context or unsupported browser.');
            const handle = await window.showDirectoryPicker();
            const root = { id: getUniqueId(), name: handle.name, type: 'folder', isOpen: true, handle, children: [] };
            async function process(h, n) {
                for await (const [name, entry] of h.entries()) {
                    const c = { id: getUniqueId(), name, handle: entry };
                    if (entry.kind === 'directory') { c.type = 'folder'; c.isOpen = false; c.children = []; await process(entry, c); }
                    else { c.type = 'file'; const f = await entry.getFile(); c.content = await f.text(); c.language = getLanguageByExtension(name); }
                    n.children.push(c);
                }
            }
            await process(handle, root);
            fileSystem = [root]; renderExplorer(); renderTabs();
        } catch (e) { if (e.name !== 'AbortError') console.error(e); }
    }

    window.saveCurrentFile = async function() {
        if (!activeFileId || !editor) return;
        const node = findNodeById(activeFileId);
        if (!node) return;
        node.content = editor.getValue();
        if (node.handle) {
            try {
                const w = await node.handle.createWritable();
                await w.write(node.content); await w.close();
            } catch (e) { logToConsole('error', `Save error: ${e.message}`); }
        }
    };

    // Listeners
    document.getElementById('new-file-btn').addEventListener('click', () => createNewItem('file'));
    document.getElementById('new-folder-btn').addEventListener('click', () => createNewItem('folder'));
    document.getElementById('collapse-all-btn').addEventListener('click', () => collapseAll());
    document.getElementById('open-folder-btn').addEventListener('click', openFolder);
    document.getElementById('save-btn').addEventListener('click', window.saveCurrentFile);
    document.getElementById('run-btn').addEventListener('click', runCode);
    document.getElementById('preview-btn').addEventListener('click', openLivePreview);

    // Bottom Panel Tab Switching
    document.querySelectorAll('.terminal-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            e.stopPropagation();
            const targetId = tab.dataset.target;
            document.querySelectorAll('.terminal-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            document.querySelectorAll('.panel-content').forEach(p => p.classList.remove('active'));
            document.getElementById(targetId).classList.add('active');
            document.getElementById('terminal-container').classList.remove('collapsed');
        });
    });


    document.getElementById('clear-console').addEventListener('click', () => {
        consoleOutput.innerHTML = '';
    });

    document.getElementById('close-terminal').addEventListener('click', () => {
        document.getElementById('terminal-container').classList.add('collapsed');
        if (editor) setTimeout(() => editor.layout(), 300);
    });

    document.getElementById('sidebar-terminal-toggle').addEventListener('click', () => {
        const container = document.getElementById('terminal-container');
        container.classList.toggle('collapsed');
        if (editor) setTimeout(() => editor.layout(), 300);
    });

    // Toggle Terminal Header
    document.querySelector('.terminal-header').addEventListener('click', (e) => {
        if (!e.target.closest('.terminal-actions') && !e.target.closest('.terminal-tab')) {
            document.getElementById('terminal-container').classList.toggle('collapsed');
            if (editor) setTimeout(() => editor.layout(), 300);
        }
    });

    // Theme Toggle Logic
    const themeCheckbox = document.getElementById('checkbox');
    let currentTheme = localStorage.getItem('editor-theme') || 'dark';
    
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        if (typeof monaco !== 'undefined' && monaco.editor) {
            monaco.editor.setTheme(theme === 'dark' ? 'vs-dark' : 'vs');
        }
        if (themeCheckbox) {
            themeCheckbox.checked = (theme === 'light');
        }
        localStorage.setItem('editor-theme', theme);
    }

    // Apply initial theme
    applyTheme(currentTheme);

    if (themeCheckbox) {
        themeCheckbox.addEventListener('change', (e) => {
            currentTheme = e.target.checked ? 'light' : 'dark';
            applyTheme(currentTheme);
        });
    }

    // Resize Logic
    function initResizers() {
        const sidebarResizer = document.getElementById('sidebar-resizer');
        const terminalResizer = document.getElementById('terminal-resizer');
        const sidebar = document.querySelector('.sidebar');
        const terminal = document.getElementById('terminal-container');

        sidebarResizer.addEventListener('mousedown', (e) => {
            document.addEventListener('mousemove', resizeSidebar);
            document.addEventListener('mouseup', stopResizeSidebar);
            sidebarResizer.classList.add('active');
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
        });

        function resizeSidebar(e) {
            const sidebarRect = sidebar.getBoundingClientRect();
            const newWidth = e.clientX - sidebarRect.left;
            if (newWidth > 160 && newWidth < 600) {
                document.documentElement.style.setProperty('--sidebar-width', `${newWidth}px`);
                if (editor) editor.layout();
            }
        }

        function stopResizeSidebar() {
            document.removeEventListener('mousemove', resizeSidebar);
            document.removeEventListener('mouseup', stopResizeSidebar);
            sidebarResizer.classList.remove('active');
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto';
            if (editor) editor.layout();
        }

        terminalResizer.addEventListener('mousedown', (e) => {
            document.addEventListener('mousemove', resizeTerminal);
            document.addEventListener('mouseup', stopResizeTerminal);
            terminalResizer.classList.add('active');
            document.body.style.cursor = 'row-resize';
            document.body.style.userSelect = 'none';
        });

        function resizeTerminal(e) {
            const newHeight = window.innerHeight - e.clientY - 25; 
            if (newHeight > 35 && newHeight < 600) {
                document.documentElement.style.setProperty('--terminal-height', `${newHeight}px`);
                terminal.classList.remove('collapsed');
                if (editor) editor.layout();
            }
        }

        function stopResizeTerminal() {
            document.removeEventListener('mousemove', resizeTerminal);
            document.removeEventListener('mouseup', stopResizeTerminal);
            terminalResizer.classList.remove('active');
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto';
            if (editor) editor.layout();
        }
    }

    initResizers();

    // Context Menu
    function showContextMenu(e, id) {
        contextTargetId = id;
        contextMenu.style.display = 'block';
        contextMenu.style.left = `${e.pageX}px`;
        contextMenu.style.top = `${e.pageY}px`;
        const n = findNodeById(id);
        document.getElementById('ctx-new-file').style.display = n?.type === 'folder' ? 'flex' : 'none';
        document.getElementById('ctx-new-folder').style.display = n?.type === 'folder' ? 'flex' : 'none';
    }
    window.addEventListener('click', () => contextMenu.style.display = 'none');
    document.getElementById('ctx-new-file').addEventListener('click', () => createNewItem('file', contextTargetId));
    document.getElementById('ctx-new-folder').addEventListener('click', () => createNewItem('folder', contextTargetId));
    document.getElementById('ctx-rename').addEventListener('click', () => renameNode(contextTargetId));
    document.getElementById('ctx-copy').addEventListener('click', () => copyNode(contextTargetId));
    document.getElementById('ctx-paste').addEventListener('click', () => pasteNode(contextTargetId));
    document.getElementById('ctx-delete').addEventListener('click', () => deleteNode(contextTargetId));

    // Execution
    function runCode() {
        const node = findNodeById(activeFileId);
        if (!node) return;
        
        // Expand terminal and set height to 1/3 of screen
        const terminal = document.getElementById('terminal-container');
        const targetHeight = Math.floor(window.innerHeight / 3);
        document.documentElement.style.setProperty('--terminal-height', `${targetHeight}px`);
        terminal.classList.remove('collapsed');
        if (editor) setTimeout(() => editor.layout(), 300);

        if (node.language === 'javascript') {
            try { 
                new Function(editor.getValue())(); 
            }
            catch (e) { logToConsole('error', e.message); }
        } else if (node.language === 'html') openLivePreview();
    }

    function openLivePreview() {
        if (!previewWindow || previewWindow.closed) previewWindow = window.open('', '_blank');
        updatePreview();
    }

    function updatePreview() {
        if (!previewWindow || previewWindow.closed) return;
        const find = (name) => {
            const search = (nodes) => {
                for (const n of nodes) { if (n.name === name) return n; if (n.children) { const r = search(n.children); if (r) return r; } }
                return null;
            };
            return search(fileSystem);
        };
        const h = find('index.html')?.content || '';
        const c = find('style.css')?.content || '';
        const j = find('main.js')?.content || '';
        previewWindow.document.open();
        previewWindow.document.write(`<!DOCTYPE html><html><head><style>${c}</style></head><body>${h}<script>${j}<\/script></body></html>`);
        previewWindow.document.close();
    }

    document.querySelectorAll('.icon-group:not(.bottom)').forEach(g => {
        g.addEventListener('click', () => {
            document.querySelectorAll('.icon-group').forEach(x => x.classList.remove('active'));
            g.classList.add('active');
        });
    });
});
