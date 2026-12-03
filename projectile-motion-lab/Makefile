CC = gcc
CFLAGS = -std=c99 -O2 -Wall -Wextra -pedantic
LDFLAGS = -lm
TARGET = projectile

all: $(TARGET)

$(TARGET): c/main.c c/projectile.c c/projectile.h
	$(CC) $(CFLAGS) c/main.c c/projectile.c $(LDFLAGS) -o $(TARGET)

run: $(TARGET)
	./$(TARGET) --v0 30.0 --angle 45.0 --h0 0.0 --g 9.81

clean:
	rm -f $(TARGET) $(TARGET).exe *.o
