import type { SampleCards } from './makeVault.js'

/** Written for Gabay, like the notes they belong to. */
export const dataStructuresCards: SampleCards = {
  'Big-O Notation': [
    { paragraph: 1, kind: 'definition', question: 'What does it mean when an operation is O(1)?', answer: 'It takes the same time no matter how large the input is.' },
    { paragraph: 2, kind: 'big-o', question: 'An algorithm takes 5n + 100 steps. What is its big-O, and why?', answer: 'O(n). For a large n the 100 hardly shows, and the 5 does not change the shape of the growth.' },
    { paragraph: 4, kind: 'big-o', question: 'What is the big-O of this code, where n is the number of items?', code: 'for a in items:\n    for b in items:\n        print(a, b)', answer: 'O(n²). The inner loop runs n times for each of the n turns of the outer loop.' },
    { paragraph: 4, kind: 'output', question: 'How many lines does this print?', code: 'items = [1, 2, 3, 4]\nfor a in items:\n    for b in items:\n        print(a, b)', answer: '16. Four turns of the outer loop, with four prints each.' },
    { paragraph: 5, kind: 'big-o', question: 'What does reading item 500 cost in an array, and in a linked list?', answer: 'O(1) in an array, O(n) in a linked list.' },
  ],
  Arrays: [
    { paragraph: 1, kind: 'definition', question: 'Why can an array read any index in O(1)?', answer: 'Every slot has the same size, so the address is just the start plus index times slot size.' },
    { paragraph: 2, kind: 'big-o', question: 'What is the big-O of inserting at the front of an array, and why?', answer: 'O(n). Every item has to move one slot to make room.' },
    { paragraph: 4, kind: 'output', question: 'What does this print?', code: 'items = [10, 20, 30]\nitems.insert(0, 5)\nprint(items[1])', answer: '10. The new 5 takes index 0, so the old first item moves to index 1.' },
    { paragraph: 2, kind: 'bug', question: 'This works, but it gets very slow when the list is long. Which line is the problem?', code: 'while items:\n    task = items.pop(0)\n    run(task)', answer: 'items.pop(0). Removing the first item shifts all the others, so each turn costs O(n).' },
    { paragraph: 5, kind: 'definition', question: 'How does a Python list keep growing when a plain array has a fixed size?', answer: 'When it runs out of room, it copies everything into a bigger array.' },
  ],
  'Linked Lists': [
    { paragraph: 1, kind: 'definition', question: 'What two things does a node hold?', answer: 'A value and a reference to the next node.' },
    { paragraph: 2, kind: 'big-o', question: 'What is the big-O of adding at the front of a linked list, and why?', answer: 'O(1). Only the new node and the head change. Nothing has to move.' },
    { paragraph: 4, kind: 'bug', question: 'This should add 5 at the front, but the list is lost. What is wrong?', code: 'node = Node(5)\nhead = node\nnode.next = head', answer: 'The last two lines are in the wrong order. head is already the new node, so it ends up pointing to itself.' },
    { paragraph: 5, kind: 'big-o', question: 'What is the big-O of reading an item by its position in a linked list, and why?', answer: 'O(n). You have to follow the references one by one to get there.' },
    { paragraph: 1, kind: 'definition', question: 'What is the head of a linked list?', answer: 'The first node, and the only one the list itself remembers.' },
  ],
  Stacks: [
    { paragraph: 1, kind: 'definition', question: 'What does LIFO mean?', answer: 'Last in, first out. The newest item leaves first.' },
    { paragraph: 3, kind: 'output', question: 'What does this print?', code: 's = []\ns.append(1)\ns.append(2)\ns.append(3)\ns.pop()\nprint(s[-1])', answer: '2. The pop removes 3, so 2 is on top.' },
    { paragraph: 4, kind: 'bug', question: 'What goes wrong here, and what is this error called?', code: 's = []\ns.append(7)\ns.pop()\ns.pop()', answer: 'Underflow. The second pop runs on an empty stack.' },
    { paragraph: 4, kind: 'big-o', question: 'What is the big-O of push and pop, and why?', answer: 'O(1) for both, because only the top changes.' },
    { paragraph: 5, kind: 'definition', question: 'What causes a stack overflow?', answer: 'Recursion that never stops. Each call is pushed until the call stack is full.' },
  ],
  Queues: [
    { paragraph: 1, kind: 'definition', question: 'What does FIFO mean?', answer: 'First in, first out. The oldest item leaves first.' },
    { paragraph: 4, kind: 'output', question: 'What does this print?', code: 'from collections import deque\nq = deque(["Ana", "Ben"])\nq.append("Carlo")\nprint(q.popleft())', answer: 'Ana. popleft removes from the front, where Ana has waited the longest.' },
    { paragraph: 5, kind: 'big-o', question: 'What is the big-O of removing the first item when a queue is built on a plain array?', answer: 'O(n), because all the other items shift.' },
    { paragraph: 1, kind: 'definition', question: 'Which end does enqueue use, and which end does dequeue use?', answer: 'enqueue adds at the back. dequeue removes from the front.' },
    { paragraph: 2, kind: 'definition', question: 'Why does a printer use a queue?', answer: 'It keeps things fair: the document that was sent first is finished first.' },
  ],
}
