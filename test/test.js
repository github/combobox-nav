import Combobox from '../dist/index.js'

const ctrlBindings = !!navigator.userAgent.match(/Macintosh/)

function press(input, key, ctrlKey) {
  input.dispatchEvent(new KeyboardEvent('keydown', {key, ctrlKey}))
}

function click(element) {
  element.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}))
  element.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, detail: 1}))
}

describe('combobox-nav', function () {
  describe('with API', function () {
    let input
    let list
    beforeEach(function () {
      document.body.innerHTML = `
        <input type="text">
        <ul role="listbox" id="list-id">
          <li id="baymax" role="option">Baymax</li>
          <li id="bb-8"><del>BB-8</del></li>
          <li id="hubot" role="option">Hubot</li>
          <li id="r2-d2" role="option">R2-D2</li>
        </ul>
      `
      input = document.querySelector('input')
      list = document.querySelector('ul')
    })

    afterEach(function () {
      document.body.innerHTML = ''
    })

    it('installs, starts, navigates, stops, and uninstalls', function () {
      const combobox = new Combobox(input, list)
      assert.equal(input.getAttribute('role'), 'combobox')
      assert.equal(input.getAttribute('aria-expanded'), 'false')
      assert.equal(input.getAttribute('aria-controls'), 'list-id')
      assert.equal(input.getAttribute('aria-autocomplete'), 'list')
      assert.equal(input.getAttribute('aria-haspopup'), 'listbox')

      combobox.start()
      assert.equal(input.getAttribute('aria-expanded'), 'true')

      press(input, 'ArrowDown')
      assert.equal(list.children[0].getAttribute('aria-selected'), 'true')
      combobox.navigate(1)
      assert.equal(list.children[2].getAttribute('aria-selected'), 'true')

      combobox.stop()
      press(input, 'ArrowDown')
      assert(!input.hasAttribute('aria-activedescendant'), 'Nothing should be selected')
      assert(!list.querySelector('[aria-selected=true]'), 'Nothing should be selected')

      combobox.destroy()
      assert.equal(list.children[2].getAttribute('aria-selected'), null)

      assert(!input.hasAttribute('role'))
      assert(!input.hasAttribute('aria-expanded'))
      assert(!input.hasAttribute('aria-controls'))
      assert(!input.hasAttribute('aria-autocomplete'))
      assert(!input.hasAttribute('aria-haspopup'))
    })
  })

  describe('composition selection in DOM roots', function () {
    let host
    let combobox

    afterEach(function () {
      if (combobox) combobox.destroy()
      if (host) host.remove()
    })

    for (const rootMode of ['light', 'open', 'closed']) {
      for (const inputTag of ['input', 'textarea']) {
        for (const firstOptionSelectionMode of ['active', 'selected']) {
          for (const eventType of ['compositionstart', 'compositionend']) {
            it(`clears ${firstOptionSelectionMode} ${inputTag} selection on ${eventType} in ${rootMode} DOM`, function () {
              host = document.createElement('div')
              document.body.append(host)
              const root = rootMode === 'light' ? host : host.attachShadow({mode: rootMode})
              const input = document.createElement(inputTag)
              const list = document.createElement('ul')
              list.id = 'composition-list'
              list.setAttribute('role', 'listbox')
              const option = document.createElement('li')
              option.id = 'composition-option'
              option.setAttribute('role', 'option')
              option.textContent = 'Baymax'
              list.append(option)
              root.append(input, list)
              const commits = []
              list.addEventListener('combobox-commit', event => commits.push(event.target))
              combobox = new Combobox(input, list, {firstOptionSelectionMode})
              combobox.start()

              if (eventType === 'compositionend') {
                input.dispatchEvent(new CompositionEvent('compositionstart'))
                combobox.resetSelection()
              }

              if (firstOptionSelectionMode === 'selected') {
                assert.equal(input.getAttribute('aria-activedescendant'), option.id)
                assert.equal(option.getAttribute('aria-selected'), 'true')
              } else {
                assert.equal(option.getAttribute('data-combobox-option-default'), 'true')
              }

              input.dispatchEvent(new CompositionEvent(eventType))

              assert.isFalse(input.hasAttribute('aria-activedescendant'))
              assert.isFalse(option.hasAttribute('aria-selected'))
              assert.isFalse(option.hasAttribute('data-combobox-option-default'))
              assert.equal(combobox.isComposing, eventType === 'compositionstart')
              assert.isTrue(input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', cancelable: true})))
              assert.deepEqual(commits, [])
            })
          }
        }
      }
    }
  })

  describe('with default setup', function () {
    let input
    let list
    let options
    let combobox
    beforeEach(function () {
      document.body.innerHTML = `
        <input type="text">
        <ul role="listbox" id="list-id">
          <li id="baymax" role="option">Baymax</li>
          <li><del>BB-8</del></li>
          <li id="hubot" role="option">Hubot</li>
          <li id="r2-d2" role="option">R2-D2</li>
          <li id="johnny-5" hidden role="option">Johnny 5</li>
          <li id="wall-e" role="option" aria-disabled="true">Wall-E</li>
          <li><a href="#link" role="option" id="link">Link</a></li>
        </ul>
      `
      input = document.querySelector('input')
      list = document.querySelector('ul')
      options = document.querySelectorAll('[role=option]')
      combobox = new Combobox(input, list)
      combobox.start()
    })

    afterEach(function () {
      combobox.destroy()
      combobox = null
      document.body.innerHTML = ''
    })

    it('updates attributes on keyboard events', function () {
      const expectedTargets = []

      document.addEventListener('combobox-commit', function ({target}) {
        expectedTargets.push(target.id)
      })

      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')

      press(input, 'ArrowDown')
      assert.equal(options[1].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'hubot')

      press(input, 'Enter')

      ctrlBindings ? press(input, 'n', true) : press(input, 'ArrowDown')
      assert.equal(options[2].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'r2-d2')

      ctrlBindings ? press(input, 'n', true) : press(input, 'ArrowDown')
      assert.equal(options[4].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'wall-e')
      press(input, 'Enter')
      click(document.getElementById('wall-e'))

      ctrlBindings ? press(input, 'n', true) : press(input, 'ArrowDown')
      assert.equal(options[5].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'link')

      press(input, 'ArrowDown')
      assert(!list.querySelector('[aria-selected=true]'), 'Nothing should be selected')
      assert(!input.hasAttribute('aria-activedescendant'), 'Nothing should be selected')

      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')

      ctrlBindings ? press(input, 'p', true) : press(input, 'ArrowUp')
      assert(!list.querySelector('[aria-selected=true]'), 'Nothing should be selected')
      assert(!input.hasAttribute('aria-activedescendant'), 'Nothing should be selected')

      press(input, 'ArrowUp')
      assert.equal(options[5].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'link')

      press(input, 'Enter')
      assert.equal(expectedTargets.length, 2)
      assert.equal(expectedTargets[0], 'hubot')
      assert.equal(expectedTargets[1], 'link')
    })

    it('fires commit events on click', function () {
      const expectedTargets = []

      document.addEventListener('combobox-commit', function ({target}) {
        expectedTargets.push(target.id)
      })

      click(document.getElementById('hubot'))
      click(document.querySelectorAll('li')[1])
      click(document.getElementById('baymax'))

      assert.equal(expectedTargets.length, 2)
      assert.equal(expectedTargets[0], 'hubot')
      assert.equal(expectedTargets[1], 'baymax')
    })

    it('fires a commit event on a direct option.click()', function () {
      const expectedTargets = []

      document.addEventListener('combobox-commit', function ({target}) {
        expectedTargets.push(target.id)
      })

      document.getElementById('hubot').click()

      assert.equal(expectedTargets.length, 1)
      assert.equal(expectedTargets[0], 'hubot')
    })

    it('fires a commit event on option.click() after a mousedown with no click', function () {
      const expectedTargets = []

      document.addEventListener('combobox-commit', function ({target}) {
        expectedTargets.push(target.id)
      })

      // A mousedown that no click follows, for example when the window loses focus.
      const option = document.getElementById('hubot')
      option.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}))

      option.click()

      assert.equal(expectedTargets.length, 2)
      assert.equal(expectedTargets[0], 'hubot')
      assert.equal(expectedTargets[1], 'hubot')
    })

    it('fires commit before a blur handler can stop the combobox', function () {
      const expectedTargets = []

      document.addEventListener('combobox-commit', function ({target}) {
        expectedTargets.push(target.id)
      })

      input.addEventListener('blur', function () {
        list.hidden = true
        combobox.clearSelection()
        combobox.stop()
      })

      const option = document.getElementById('hubot')
      option.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}))
      input.dispatchEvent(new FocusEvent('blur'))
      option.dispatchEvent(new MouseEvent('mouseup', {bubbles: true, cancelable: true}))
      option.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, detail: 1}))

      assert.equal(expectedTargets.length, 1)
      assert.equal(expectedTargets[0], 'hubot')
    })

    it('fires select events on navigating', function () {
      const expectedTargets = []

      document.addEventListener('combobox-select', function ({target}) {
        expectedTargets.push(target.id)
      })

      press(input, 'ArrowDown')
      press(input, 'ArrowDown')

      assert.equal(expectedTargets.length, 2)
      assert.equal(expectedTargets[0], 'baymax')
      assert.equal(expectedTargets[1], 'hubot')
    })

    it('clear selection on input operation', function () {
      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')

      press(input, 'ArrowLeft')
      assert(!list.querySelector('[aria-selected=true]'), 'Nothing should be selected')
      assert(!input.hasAttribute('aria-activedescendant'), 'Nothing should be selected')

      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')

      press(input, 'Control', true)
      assert.equal(options[0].getAttribute('aria-selected'), 'true', 'Selection stays on modifier keydown')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax', 'Selection stays on modifier keydown')

      press(input, 'Backspace')
      assert(!list.querySelector('[aria-selected=true]'), 'Nothing should be selected')
      assert(!input.hasAttribute('aria-activedescendant'), 'Nothing should be selected')
    })

    it('fires event and follows the link on click', function () {
      let eventFired = false
      document.addEventListener('combobox-commit', function () {
        eventFired = true
      })

      click(document.querySelectorAll('[role=option]')[5])
      assert(eventFired)
      assert.equal(window.location.hash, '#link')
    })

    it('clears aria-activedescendant and sets aria-selected=false when cleared', function () {
      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')

      combobox.clearSelection()

      assert.equal(options[0].getAttribute('aria-selected'), null)
      assert.equal(input.hasAttribute('aria-activedescendant'), false)
    })

    it('scrolls when the selected item is not in view', function () {
      list.style.overflow = 'auto'
      list.style.height = '18px'
      list.style.position = 'relative'
      assert.equal(list.scrollTop, 0)

      press(input, 'ArrowDown')
      assert.equal(options[0].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'baymax')
      assert.equal(list.scrollTop, 0)

      press(input, 'ArrowDown')

      assert.equal(options[1].getAttribute('aria-selected'), 'true')
      assert.equal(input.getAttribute('aria-activedescendant'), 'hubot')
      assert.equal(list.scrollTop, options[1].offsetTop)
    })
  })

  describe('with defaulting to the first option being active', function () {
    let input
    let list
    let options
    let combobox
    beforeEach(function () {
      document.body.innerHTML = `
        <input type="text">
        <ul role="listbox" id="list-id">
          <li id="baymax" role="option">Baymax</li>
          <li><del>BB-8</del></li>
          <li id="hubot" role="option">Hubot</li>
          <li id="r2-d2" role="option">R2-D2</li>
          <li id="johnny-5" hidden role="option">Johnny 5</li>
          <li id="wall-e" role="option" aria-disabled="true">Wall-E</li>
          <li><a href="#link" role="option" id="link">Link</a></li>
        </ul>
      `
      input = document.querySelector('input')
      list = document.querySelector('ul')
      options = document.querySelectorAll('[role=option]')
      combobox = new Combobox(input, list, {firstOptionSelectionMode: 'active'})
      combobox.start()
    })

    afterEach(function () {
      combobox.destroy()
      combobox = null
      document.body.innerHTML = ''
    })

    it('indicates first option when started', () => {
      assert.equal(document.querySelector('[data-combobox-option-default]'), options[0])
      assert.equal(document.querySelectorAll('[data-combobox-option-default]').length, 1)
      assert.equal(list.children[0].getAttribute('aria-selected'), null)
    })

    it('indicates first option when restarted', () => {
      combobox.stop()
      combobox.start()
      assert.equal(document.querySelector('[data-combobox-option-default]'), options[0])
    })

    it('first item remains active when typing', () => {
      const text = 'R2-D2'
      for (let i = 0; i < text.length; i++) {
        press(input, text[i])
      }

      assert.equal(document.querySelector('[data-combobox-option-default]'), options[0])
    })

    it('applies default option on Enter', () => {
      let commits = 0
      document.addEventListener('combobox-commit', () => commits++)

      assert.equal(commits, 0)
      press(input, 'Enter')
      assert.equal(commits, 1)
    })

    it('clears default indication when navigating', () => {
      combobox.navigate(1)
      assert.equal(document.querySelectorAll('[data-combobox-option-default]').length, 0)
    })

    it('resets default indication when selection reset', () => {
      combobox.navigate(1)
      combobox.resetSelection()
      assert.equal(document.querySelectorAll('[data-combobox-option-default]').length, 1)
    })

    it('removes default indication when selection cleared', () => {
      combobox.navigate(1)
      combobox.clearSelection()
      assert.equal(document.querySelectorAll('[data-combobox-option-default]').length, 0)
    })

    it('does not error when no options are visible', () => {
      assert.doesNotThrow(() => {
        document.getElementById('list-id').style.display = 'none'
        combobox.clearSelection()
      })
    })
  })

  describe('with defaulting to the first option being selected', function () {
    let input
    let list
    let combobox
    beforeEach(function () {
      document.body.innerHTML = `
        <input type="text">
        <ul role="listbox" id="list-id">
          <li id="baymax" role="option">Baymax</li>
          <li><del>BB-8</del></li>
          <li id="hubot" role="option">Hubot</li>
          <li id="r2-d2" role="option">R2-D2</li>
          <li><a href="#link" role="option" id="link">Link</a></li>
        </ul>
      `
      input = document.querySelector('input')
      list = document.querySelector('ul')
      combobox = new Combobox(input, list, {firstOptionSelectionMode: 'selected'})
      combobox.start()
    })

    afterEach(function () {
      combobox.destroy()
      combobox = null
      document.body.innerHTML = ''
    })

    it('focuses first option when started', () => {
      // Does not set the default attribute
      assert.equal(document.querySelectorAll('[data-combobox-option-default]').length, 0)
      // Item is correctly selected
      assert.equal(list.children[0].getAttribute('aria-selected'), 'true')
    })

    it('first item remains selected when typing', () => {
      const text = 'R2-D2'
      for (let i = 0; i < text.length; i++) {
        press(input, text[i])
      }

      assert.equal(list.children[0].getAttribute('aria-selected'), 'true')
    })

    it('pressing key down off the last item will have no items selected', () => {
      // Get all visible options in the list
      const options = document.querySelectorAll('[role=option]:not([aria-hidden=true])')
      // Key press down for each item and ensure the next is selected
      for (let i = 0; i < options.length; i++) {
        if (i > 0) {
          assert.equal(options[i - 1].getAttribute('aria-selected'), null)
        }

        assert.equal(options[i].getAttribute('aria-selected'), 'true')
        press(input, 'ArrowDown')
      }

      const selected = document.querySelectorAll('[aria-selected]')
      assert.equal(selected.length, 0)
    })

    it('indicates first option when restarted', () => {
      combobox.stop()
      combobox.start()
      assert.equal(list.children[0].getAttribute('aria-selected'), 'true')
    })

    it('applies default option on Enter', () => {
      let commits = 0
      document.addEventListener('combobox-commit', () => commits++)

      assert.equal(commits, 0)
      press(input, 'Enter')
      assert.equal(commits, 1)
    })

    it('does not error when no options are visible', () => {
      assert.doesNotThrow(() => {
        document.getElementById('list-id').style.display = 'none'
        combobox.clearSelection()
      })
    })
  })

  describe('with missing IDs on options', function () {
    let input
    let list
    beforeEach(function () {
      document.body.innerHTML = `
        <input type="text">
        <ul role="listbox" id="list-id">
          <li role="option">Baymax</li>
          <li id="hubot" role="option">Hubot</li>
          <li role="option">R2-D2</li>
        </ul>
      `
      input = document.querySelector('input')
      list = document.querySelector('ul')
    })

    afterEach(function () {
      document.body.innerHTML = ''
    })

    it('automatically adds and removes option IDs when needed for aria-activedescendant', function () {
      const combobox = new Combobox(input, list)
      combobox.start()
      assert.equal(input.getAttribute('aria-expanded'), 'true')

      press(input, 'ArrowDown')
      assert.equal(input.getAttribute('aria-activedescendant'), 'list-id-selected')
      assert.equal(list.children[0].getAttribute('id'), 'list-id-selected')
      assert.equal(list.children[1].getAttribute('id'), 'hubot')
      assert.equal(list.children[2].getAttribute('id'), null)

      press(input, 'ArrowDown')
      assert.equal(input.getAttribute('aria-activedescendant'), 'hubot')
      assert.equal(list.children[0].getAttribute('id'), null)
      assert.equal(list.children[1].getAttribute('id'), 'hubot')
      assert.equal(list.children[2].getAttribute('id'), null)

      press(input, 'ArrowDown')
      assert.equal(input.getAttribute('aria-activedescendant'), 'list-id-selected')
      assert.equal(list.children[0].getAttribute('id'), null)
      assert.equal(list.children[1].getAttribute('id'), 'hubot')
      assert.equal(list.children[2].getAttribute('id'), 'list-id-selected')

      press(input, 'Escape')
      assert.equal(input.getAttribute('aria-activedescendant'), null)
      assert.equal(list.children[0].getAttribute('id'), null)
      assert.equal(list.children[1].getAttribute('id'), 'hubot')
      assert.equal(list.children[2].getAttribute('id'), null)
    })

    it('avoids collisions with existing IDs when automatically adding option IDs', function () {
      const div = document.createElement('div')
      div.setAttribute('id', 'list-id-selected')
      document.body.appendChild(div)

      const combobox = new Combobox(input, list)
      combobox.start()
      assert.equal(input.getAttribute('aria-expanded'), 'true')

      press(input, 'ArrowDown')
      assert.equal(input.getAttribute('aria-activedescendant'), null)
      assert.equal(list.children[0].getAttribute('id'), null)
      assert.equal(list.children[1].getAttribute('id'), 'hubot')
      assert.equal(list.children[2].getAttribute('id'), null)
    })

    it('moves generated IDs backwards with the selected option', function () {
      list.children[1].removeAttribute('id')
      const combobox = new Combobox(input, list)
      combobox.start()
      press(input, 'ArrowDown')
      press(input, 'ArrowDown')
      press(input, 'ArrowUp')

      assert.equal(list.children[0].id, 'list-id-selected')
      assert.equal(list.children[1].getAttribute('id'), null)
      assert.equal(input.getAttribute('aria-activedescendant'), list.children[0].id)
      assert.equal(document.getElementById(input.getAttribute('aria-activedescendant')), list.children[0])
      combobox.destroy()
    })
  })
})
