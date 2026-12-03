const SINK_SELECTOR = '.tox-tinymce-aux'
const DIALOG_WRAPPER_SELECTOR = '.el-dialog__wrapper, .el-drawer__wrapper'
const FULLSCREEN_ATTR = 'data-ns-dialog-fullscreen'
const FULLSCREEN_DIMENSIONS = ['top', 'left', 'width', 'height']
const scopes = new Map()

export function snapshotSinks(doc = document) {
  return Array.from(doc.querySelectorAll(SINK_SELECTOR))
}

function syncPosition(scope) {
  const { sink, dialogRoot, viewport, fullscreenContainer } = scope
  // TinyMCE 按页面坐标定位菜单，移动浮层后仍以页面原点为基准。
  sink.style.setProperty('left', `${-viewport.pageXOffset}px`, 'important')
  sink.style.setProperty('top', `${-viewport.pageYOffset}px`, 'important')
  if (fullscreenContainer) {
    const rect = dialogRoot.getBoundingClientRect()
    FULLSCREEN_DIMENSIONS.forEach(dimension => {
      fullscreenContainer.style.setProperty(`--ns-editor-fullscreen-${dimension}`, `${rect[dimension]}px`)
    })
  }
}

function restoreFullscreen(scope) {
  const { fullscreenContainer } = scope
  if (!fullscreenContainer) return
  fullscreenContainer.removeAttribute(FULLSCREEN_ATTR)
  FULLSCREEN_DIMENSIONS.forEach(dimension => {
    fullscreenContainer.style.removeProperty(`--ns-editor-fullscreen-${dimension}`)
  })
  scope.fullscreenContainer = null
}

export function bindEditorOverlay(editor, previousSinks) {
  editor.on('PostRender', () => {
    const container = editor.getContainer()
    const doc = container.ownerDocument
    // Silver 同步把新浮层追加到 body。过滤已认领的浮层，兼容同时初始化的实例。
    const sink = snapshotSinks(doc).reverse().find(node => (
      node.parentNode === doc.body && !node.hasAttribute('data-ns-overlay-editor') && !previousSinks.includes(node)
    ))
    if (!sink) return

    const dialogRoot = container.closest(DIALOG_WRAPPER_SELECTOR) || container.closest('.el-dialog')
    const viewport = doc.defaultView
    const scope = { editor, sink, dialogRoot, viewport, fullscreenContainer: null, onViewportChange: null }
    scopes.set(editor.id, scope)
    sink.setAttribute('data-ns-overlay-editor', editor.id)
    if (!dialogRoot) return

    dialogRoot.appendChild(sink)
    sink.setAttribute('data-ns-dialog-overlay', '')
    scope.onViewportChange = () => syncPosition(scope)
    scope.onViewportChange()
    viewport.addEventListener('scroll', scope.onViewportChange, true)
    viewport.addEventListener('resize', scope.onViewportChange)
  })

  editor.on('FullscreenStateChanged', ({ state }) => {
    const scope = scopes.get(editor.id)
    if (!scope || scope.editor !== editor || !scope.dialogRoot) return
    if (state) {
      scope.fullscreenContainer = editor.getContainer()
      scope.fullscreenContainer.setAttribute(FULLSCREEN_ATTR, '')
      syncPosition(scope)
    } else {
      restoreFullscreen(scope)
    }
  })

  editor.on('remove', () => cleanupEditorOverlay(editor.id, editor))
}

export function getOverlayRoot(editor) {
  const scope = editor && scopes.get(editor.id)
  return scope && scope.editor === editor ? scope.sink : null
}

export function cleanupEditorOverlay(editorId, editor) {
  const scope = scopes.get(editorId)
  if (!scope || (editor && scope.editor !== editor)) return
  const { sink, viewport, onViewportChange } = scope
  if (onViewportChange) {
    viewport.removeEventListener('scroll', onViewportChange, true)
    viewport.removeEventListener('resize', onViewportChange)
  }
  restoreFullscreen(scope)
  if (sink.parentNode) sink.parentNode.removeChild(sink)
  scopes.delete(editorId)
}
