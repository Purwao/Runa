import { useState } from "react"

interface AddEventProps {
  onAdd: (event: {
    title: string
    date: string
    time: string
    description: string
    source: "user" | "runa"
  }) => void
}


export function AddEvent({ onAdd }: AddEventProps) {

  const [title, setTitle] = useState("")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [description, setDescription] = useState("")


  function handleSubmit() {

    if (!title || !date) return


    onAdd({
      title,
      date,
      time,
      description,
      source: "user"
    })


    // reset form
    setTitle("")
    setDate("")
    setTime("")
    setDescription("")
  }


  return (
    <div className="rounded-xl border border-line bg-surface p-4">

      <h2 className="text-sm font-medium text-ink">
        Add Event
      </h2>


      <div className="mt-4 flex flex-col gap-3">

        <input
          className="rounded-lg border border-line bg-transparent p-2 text-sm"
          placeholder="Event title"
          value={title}
          onChange={(e)=>setTitle(e.target.value)}
        />


        <input
          type="date"
          className="rounded-lg border border-line bg-transparent p-2 text-sm"
          value={date}
          onChange={(e)=>setDate(e.target.value)}
        />


        <input
          type="time"
          className="rounded-lg border border-line bg-transparent p-2 text-sm"
          value={time}
          onChange={(e)=>setTime(e.target.value)}
        />


        <textarea
          className="rounded-lg border border-line bg-transparent p-2 text-sm"
          placeholder="Description (optional)"
          value={description}
          onChange={(e)=>setDescription(e.target.value)}
        />


        <button
          className="rounded-lg bg-accent px-3 py-2 text-sm text-white"
          onClick={handleSubmit}
        >
          Save Event
        </button>

      </div>

    </div>
  )
}