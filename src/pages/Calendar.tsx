import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import {
  getEvents,
  addEvent,
  deleteEvent,
} from "../data/calendardata";

import { AddEventModal } from "../components/Calendar/AddEventModal";


const pad = (n: number) =>
  String(n).padStart(2, "0");


export function Calendar() {

  const [events, setEvents] = useState(getEvents());

  const [showAddEvent, setShowAddEvent] = useState(false);


  const today = new Date();

  const year = today.getFullYear();

  const month = today.getMonth();

  const todayNum = today.getDate();


  const monthLabel = today.toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric",
    }
  );


  const weekdays = [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ];


  const totalDays =
    new Date(year, month + 1, 0).getDate();


  const leadingBlanks =
    (new Date(year, month, 1).getDay() + 6) % 7;


  const trailingBlanks =
    (7 - ((leadingBlanks + totalDays) % 7)) % 7;


  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from(
      { length: totalDays },
      (_, i) => i + 1
    ),
    ...Array(trailingBlanks).fill(null),
  ];



  const eventsForDay = (day: number) => {

    const dateStr =
      `${year}-${pad(month + 1)}-${pad(day)}`;

    return events.filter(
      (e) => e.date === dateStr
    );

  };



  return (

    <div className="max-w-4xl">


      {/* HEADER */}

      <div className="mb-6 flex items-center justify-between">

        <div>

          <h1 className="font-serif text-[26px] font-normal text-ink">
            {monthLabel}
          </h1>


          <p className="text-[14px] text-muted">
            {events.length} events this month
          </p>

        </div>



        <div className="flex items-center gap-2">


          <button
            className="
              rounded-lg
              bg-accent
              px-3 py-2
              text-sm text-white
              hover:opacity-90
            "
            onClick={() => {
              setShowAddEvent(true);
            }}
          >
            + Add Event
          </button>



          <button
            className="
              rounded-lg
              border border-line
              p-1.5
              text-muted
              hover:bg-surface-hover
            "
          >
            <ChevronLeft size={16}/>
          </button>



          <button
            className="
              rounded-lg
              border border-line
              p-1.5
              text-muted
              hover:bg-surface-hover
            "
          >
            <ChevronRight size={16}/>
          </button>


        </div>

      </div>





      <div className="grid grid-cols-[1fr_260px] gap-5">



        {/* CALENDAR */}

        <div className="
          rounded-xl
          border border-line
          bg-surface
          p-4
        ">


          <div className="
            mb-2
            grid grid-cols-7
            text-center
            text-[12px]
            text-muted
          ">

            {weekdays.map((d)=>(
              <div key={d}>
                {d}
              </div>
            ))}

          </div>




          <div className="
            grid grid-cols-7
            gap-1.5
          ">


            {cells.map((cell,i)=>{


              if(cell === null)
                return <div key={i}/>



              const isToday =
                cell === todayNum;



              const dayEvents =
                eventsForDay(cell);



              return (

                <div
                  key={i}
                  className={`
                    flex
                    min-h-[74px]
                    flex-col
                    rounded-lg
                    p-1.5
                    text-[13px]

                    ${
                      isToday
                      ? "bg-accent-soft"
                      : "hover:bg-surface-hover"
                    }
                  `}
                >


                  <span
                    className={
                      isToday
                      ? "font-medium text-accent"
                      : "text-ink"
                    }
                  >
                    {cell}
                  </span>



                  <div className="mt-1 flex flex-col gap-1">

                    {dayEvents.map((e)=>(

                      <span
                        key={e.id}
                        className={`
                          truncate
                          rounded
                          px-1
                          py-0.5
                          text-[11px]

                          ${
                            e.source === "runa"
                            ? "bg-warm/20 text-warm"
                            : "bg-accent-soft text-accent"
                          }
                        `}
                      >

                        {e.title}

                      </span>

                    ))}


                  </div>


                </div>

              );


            })}


          </div>


        </div>







        {/* UPCOMING */}


        <div className="
          rounded-xl
          border border-line
          bg-surface
          p-4
        ">


          <p className="mb-3 text-[13px] text-muted">
            Upcoming
          </p>



          <div className="flex flex-col gap-3">


            {events
              .slice()
              .sort(
                (a,b)=>
                a.date.localeCompare(b.date)
              )
              .map((e)=>(


              <div
                key={e.id}
                className="
                  flex
                  items-start
                  justify-between
                  gap-2.5
                "
              >


                <div className="flex items-start gap-2.5">


                  <span
                    className={`
                      mt-1.5
                      h-1.5
                      w-1.5
                      rounded-full

                      ${
                        e.source === "runa"
                        ? "bg-warm"
                        : "bg-accent"
                      }
                    `}
                  />



                  <div>

                    <p className="text-[14px] text-ink">
                      {e.title}
                    </p>


                    <p className="text-[12px] text-muted">
                      {e.date}
                      {e.time ? ` · ${e.time}` : ""}
                    </p>


                  </div>


                </div>




                <button
                  className="
                    text-xs
                    text-muted
                    hover:text-red-400
                  "
                  onClick={()=>{

                    deleteEvent(e.id);

                    setEvents(getEvents());

                  }}
                >
                  Delete
                </button>



              </div>


            ))}


          </div>


        </div>


      </div>






      {/* MODAL */}


      <AddEventModal

        open={showAddEvent}

        onClose={()=>{
          setShowAddEvent(false);
        }}


        onAdd={(event)=>{


          const newEvent =
            addEvent(event);



          setEvents([
            ...events,
            newEvent,
          ]);

        }}


      />



    </div>

  );
}