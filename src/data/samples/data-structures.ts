import { dataStructuresCards } from './data-structures-cards.js'
import { makeVault } from './makeVault.js'

/** Written for Gabay. Not taken from any course material. */
export const dataStructures = makeVault(
  { id: 'sample-cs', name: 'Data Structures (sample)', mode: 'cs', examFormat: 'code tracing and short answers' },
  'Gabay sample reading: Data Structures',
  [
    {
      title: 'Big-O Notation',
      summary:
        'Big-O describes how the work an algorithm does grows as its input grows. It lets you compare two solutions without timing them on a real computer.',
      priority: 3,
      paragraphs: [
        'Suppose a list has n items. Reading the first item takes the same time no matter how long the list is, so we call it O(1), or constant time. Checking every item takes twice as long when the list doubles, so we call it O(n), or linear time.',
        'Only the fastest-growing part matters. An algorithm that takes 3n + 20 steps is O(n), because for a large n the 20 hardly shows and the 3 does not change the shape of the growth.',
        { code: 'for a in items:\n    for b in items:\n        print(a, b)' },
        'The code above is O(n²). The inner loop runs n times for each of the n turns of the outer loop, so 10 items print 100 lines and 100 items print 10,000.',
        'The same task can have a different cost in a different structure. Reading item 500 is O(1) in [[Arrays]] but O(n) in [[Linked Lists]]. That difference is usually the reason to pick one over the other.',
      ],
      keyTerms: [
        { term: 'O(1)', meaning: 'The work stays the same however large the input is.' },
        { term: 'O(n)', meaning: 'The work grows in step with the size of the input.' },
        { term: 'O(n²)', meaning: 'Doubling the input makes the work about four times larger.' },
      ],
    },
    {
      title: 'Arrays',
      summary:
        'An array keeps its items side by side in memory. That makes reading any position instant, but adding or removing near the front slow.',
      priority: 2,
      paragraphs: [
        'Every slot in an array has the same size, so the computer can work out where any item is: start address plus index times slot size. This is why reading items[500] costs the same as reading items[0], which is O(1) in [[Big-O Notation]].',
        'Inserting at the front is slow. Every item has to move one slot to the right to make room, so the cost is O(n). Removing the first item has the same problem in the other direction.',
        { code: 'items = [10, 20, 30]\nitems.insert(0, 5)\nprint(items[1])' },
        'This prints 10. After 5 goes in at index 0, the old first item moves to index 1.',
        'A plain array has a fixed size. Python lists and Java ArrayLists hide this by copying everything into a bigger array when they run out of room. If you add and remove at the front all the time, [[Linked Lists]] may suit you better.',
      ],
      keyTerms: [
        { term: 'Index', meaning: "An item's position, counted from 0 in most languages." },
        { term: 'Contiguous memory', meaning: 'Memory slots that sit directly next to each other.' },
        { term: 'Dynamic array', meaning: 'An array that copies itself into a larger one when it is full.' },
      ],
    },
    {
      title: 'Linked Lists',
      summary:
        'A linked list stores each item in its own node, and each node points to the next one. Changing the front is instant, but finding an item means walking there.',
      priority: 2,
      paragraphs: [
        'A node holds two things: a value and a reference to the next node. The list itself only remembers the first node, called the head. The last node points to nothing.',
        'Adding at the front is O(1). Make a new node, point it at the current head, then call it the new head. Nothing has to move, unlike in [[Arrays]].',
        { code: 'node = Node(5)\nnode.next = head\nhead = node' },
        'The order of those lines matters. If you set head = node first, node.next = head makes the node point to itself, and the rest of the list is lost.',
        'Reaching item 500 means following 500 references, so reading by position is O(n). Linked lists are a common way to build [[Stacks]] and [[Queues]], which only ever touch the ends.',
      ],
      keyTerms: [
        { term: 'Node', meaning: 'One item in the list: a value plus a reference to the next node.' },
        { term: 'Head', meaning: 'The first node, and the only way into the list.' },
        { term: 'Traversal', meaning: 'Visiting nodes one by one by following the references.' },
      ],
    },
    {
      title: 'Stacks',
      summary:
        'A stack only lets you touch its top. The last item you put in is the first one you take out, like a pile of plates.',
      priority: 3,
      paragraphs: [
        'A stack has two main operations. push puts an item on top, and pop takes the top item off. This order is called LIFO: last in, first out.',
        { code: 's = []\ns.append(1)\ns.append(2)\ns.append(3)\ns.pop()\nprint(s[-1])' },
        'This prints 2. The three appends push 1, 2 and 3. The pop removes 3, so 2 is now on top.',
        'push and pop are both O(1), because only the top changes. Popping an empty stack is an error called underflow, so check that it has something in it first.',
        'Your programs already use a stack. Each function call is pushed onto the call stack, and returning pops it. Recursion that never stops fills the call stack, which is what a stack overflow is.',
        'If you need the oldest item first instead of the newest, see [[Queues]].',
      ],
      keyTerms: [
        { term: 'LIFO', meaning: 'Last in, first out: the newest item leaves first.' },
        { term: 'Underflow', meaning: 'Trying to pop from an empty stack.' },
        { term: 'Call stack', meaning: 'The stack a program uses to remember which function to return to.' },
      ],
    },
    {
      title: 'Queues',
      summary:
        'A queue adds at the back and removes from the front. The first item in is the first one out, like a line at a canteen.',
      priority: 2,
      paragraphs: [
        'enqueue adds an item at the back, and dequeue removes the one at the front. This order is called FIFO: first in, first out. It is the opposite of [[Stacks]].',
        'Queues keep things fair. A printer finishes the document that was sent first, and a server can answer requests in the order they arrived.',
        { code: 'from collections import deque\nq = deque(["Ana", "Ben"])\nq.append("Carlo")\nprint(q.popleft())' },
        'This prints Ana. Carlo joins at the back, and popleft removes from the front, where Ana has been waiting the longest.',
        'Building a queue on plain [[Arrays]] has a trap: removing the first item shifts all the others, which is O(n). A deque avoids this, and so does a linked list that remembers both its ends.',
      ],
      keyTerms: [
        { term: 'FIFO', meaning: 'First in, first out: the oldest item leaves first.' },
        { term: 'Enqueue', meaning: 'Add an item at the back of the queue.' },
        { term: 'Dequeue', meaning: 'Remove the item at the front of the queue.' },
      ],
    },
  ],
  dataStructuresCards,
)
